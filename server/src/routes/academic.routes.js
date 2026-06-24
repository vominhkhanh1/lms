import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLog.js';

const router = Router();

// ── #30,56 Khoa ─────────────────────────────────────────────────────────
router.get('/departments', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT d.*, u.full_name AS dean_name FROM departments d
     LEFT JOIN users u ON u.id = d.dean_id ORDER BY d.id`
  );
  res.json({ success: true, departments: rows });
}));

router.post('/departments', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  const { code, name, deanId } = req.body;
  if (!code || !name) throw new ApiError(400, 'Thiếu mã hoặc tên khoa');
  const [result] = await pool.query('INSERT INTO departments (code, name, dean_id) VALUES (?, ?, ?)', [code, name, deanId || null]);
  await logActivity(req, { action: 'create_department', entityType: 'department', entityId: result.insertId });
  res.status(201).json({ success: true, id: result.insertId });
}));

router.put('/departments/:id', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  const { name, deanId } = req.body;
  await pool.query('UPDATE departments SET name = COALESCE(?, name), dean_id = ? WHERE id = ?', [name, deanId ?? null, req.params.id]);
  res.json({ success: true });
}));

router.delete('/departments/:id', requireAuth, requireRole('admin'), ah(async (req, res) => {
  await pool.query('DELETE FROM departments WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

// ── #57 Bộ môn ──────────────────────────────────────────────────────────
router.get('/divisions', requireAuth, ah(async (req, res) => {
  const { departmentId } = req.query;
  let sql = 'SELECT * FROM divisions';
  const params = [];
  if (departmentId) { sql += ' WHERE department_id = ?'; params.push(departmentId); }
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, divisions: rows });
}));

router.post('/divisions', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  const { departmentId, code, name, headId } = req.body;
  const [result] = await pool.query(
    'INSERT INTO divisions (department_id, code, name, head_id) VALUES (?, ?, ?, ?)',
    [departmentId, code, name, headId || null]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

// ── #29 Ngành học ───────────────────────────────────────────────────────
router.get('/majors', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM majors ORDER BY id');
  res.json({ success: true, majors: rows });
}));

router.post('/majors', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  const { departmentId, code, name, totalCredits } = req.body;
  if (!departmentId || !code || !name) throw new ApiError(400, 'Thiếu thông tin ngành học');
  const [result] = await pool.query(
    'INSERT INTO majors (department_id, code, name, total_credits) VALUES (?, ?, ?, ?)',
    [departmentId, code, name, totalCredits || 120]
  );
  await logActivity(req, { action: 'create_major', entityType: 'major', entityId: result.insertId });
  res.status(201).json({ success: true, id: result.insertId });
}));

router.put('/majors/:id', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  const { name, totalCredits } = req.body;
  await pool.query('UPDATE majors SET name = COALESCE(?, name), total_credits = COALESCE(?, total_credits) WHERE id = ?', [name, totalCredits, req.params.id]);
  res.json({ success: true });
}));

router.delete('/majors/:id', requireAuth, requireRole('admin'), ah(async (req, res) => {
  await pool.query('DELETE FROM majors WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

// ── #31 Niên khóa ───────────────────────────────────────────────────────
router.get('/academic-years', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM academic_years ORDER BY start_date DESC');
  res.json({ success: true, academicYears: rows });
}));

router.post('/academic-years', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  const { name, startDate, endDate, isCurrent } = req.body;
  if (!name || !startDate || !endDate) throw new ApiError(400, 'Thiếu thông tin niên khóa');
  if (isCurrent) await pool.query('UPDATE academic_years SET is_current = 0');
  const [result] = await pool.query(
    'INSERT INTO academic_years (name, start_date, end_date, is_current) VALUES (?, ?, ?, ?)',
    [name, startDate, endDate, isCurrent ? 1 : 0]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

// ── #27,40 Lớp sinh viên (lớp hành chính) + cố vấn học tập ────────────────
router.get('/cohorts', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.*, m.name AS major_name, ay.name AS year_name, u.full_name AS advisor_name
     FROM student_cohorts c
     LEFT JOIN majors m ON m.id = c.major_id
     LEFT JOIN academic_years ay ON ay.id = c.academic_year_id
     LEFT JOIN users u ON u.id = c.advisor_id
     ORDER BY c.id DESC`
  );
  res.json({ success: true, cohorts: rows });
}));

router.post('/cohorts', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  const { code, name, majorId, academicYearId, advisorId } = req.body;
  if (!code || !name || !majorId || !academicYearId) throw new ApiError(400, 'Thiếu thông tin lớp sinh viên');
  const [result] = await pool.query(
    'INSERT INTO student_cohorts (code, name, major_id, academic_year_id, advisor_id) VALUES (?, ?, ?, ?, ?)',
    [code, name, majorId, academicYearId, advisorId || null]
  );
  await logActivity(req, { action: 'create_cohort', entityType: 'student_cohort', entityId: result.insertId });
  res.status(201).json({ success: true, id: result.insertId });
}));

router.put('/cohorts/:id', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  const { name, advisorId } = req.body; // #40 đổi cố vấn học tập
  await pool.query('UPDATE student_cohorts SET name = COALESCE(?, name), advisor_id = ? WHERE id = ?', [name, advisorId ?? null, req.params.id]);
  res.json({ success: true });
}));

// ── #32-36 Trạng thái học của sinh viên ───────────────────────────────────
// changeType: 'transfer_cohort' | 'suspend' | 'defer' | 'dropout' | 'restore'
router.post('/students/:id/status', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  const studentId = req.params.id;
  const { changeType, toValue, reason } = req.body;
  const map = {
    transfer_cohort: 'studying', suspend: 'suspended', defer: 'deferred',
    dropout: 'dropped_out', restore: 'studying',
  };
  if (!map[changeType]) throw new ApiError(400, 'Loại thay đổi không hợp lệ');

  const [[before]] = await pool.query('SELECT * FROM student_profiles WHERE user_id = ?', [studentId]);
  if (!before) throw new ApiError(404, 'Không tìm thấy hồ sơ sinh viên');

  if (changeType === 'transfer_cohort') {
    await pool.query('UPDATE student_profiles SET cohort_id = ?, enrollment_status = ? WHERE user_id = ?', [toValue, map[changeType], studentId]);
  } else {
    await pool.query('UPDATE student_profiles SET enrollment_status = ? WHERE user_id = ?', [map[changeType], studentId]);
  }
  await pool.query(
    'INSERT INTO student_status_history (student_id, change_type, from_value, to_value, reason, changed_by) VALUES (?, ?, ?, ?, ?, ?)',
    [studentId, changeType, before.enrollment_status, changeType === 'transfer_cohort' ? String(toValue) : map[changeType], reason || null, req.user.id]
  );
  await logActivity(req, { action: `student_${changeType}`, entityType: 'student', entityId: Number(studentId), description: reason });
  res.json({ success: true });
}));

router.get('/students/:id/status-history', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT h.*, u.full_name AS changed_by_name FROM student_status_history h
     LEFT JOIN users u ON u.id = h.changed_by WHERE h.student_id = ? ORDER BY h.id DESC`,
    [req.params.id]
  );
  res.json({ success: true, history: rows });
}));

// #26 Hồ sơ sinh viên đầy đủ (join users + student_profiles + cohort)
router.get('/students/:id/profile', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id, u.full_name, u.username, u.email, u.phone, u.avatar_base64, u.status AS account_status,
            sp.*, c.name AS cohort_name, m.name AS major_name
     FROM users u
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     LEFT JOIN student_cohorts c ON c.id = sp.cohort_id
     LEFT JOIN majors m ON m.id = c.major_id
     WHERE u.id = ?`,
    [req.params.id]
  );
  if (!rows[0]) throw new ApiError(404, 'Không tìm thấy sinh viên');
  res.json({ success: true, profile: rows[0] });
}));

// ── #58 Chương trình đào tạo + #66 môn trong CTĐT ─────────────────────────
router.get('/curricula', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.*, m.name AS major_name FROM curricula c LEFT JOIN majors m ON m.id = c.major_id ORDER BY c.id DESC`
  );
  res.json({ success: true, curricula: rows });
}));

router.post('/curricula', requireAuth, requireRole('depthead', 'training', 'admin'), ah(async (req, res) => {
  const { majorId, name, academicYearId, totalCredits } = req.body;
  const [result] = await pool.query(
    'INSERT INTO curricula (major_id, name, academic_year_id, total_credits) VALUES (?, ?, ?, ?)',
    [majorId, name, academicYearId || null, totalCredits || 120]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

router.post('/curricula/:id/subjects', requireAuth, requireRole('depthead', 'training', 'admin'), ah(async (req, res) => {
  const { subjectId, semesterOrder, isRequired } = req.body;
  await pool.query(
    `INSERT INTO curriculum_subjects (curriculum_id, subject_id, semester_order, is_required)
     VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE semester_order = VALUES(semester_order), is_required = VALUES(is_required)`,
    [req.params.id, subjectId, semesterOrder || 1, isRequired === false ? 0 : 1]
  );
  res.json({ success: true });
}));

router.get('/curricula/:id/subjects', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT cs.*, s.code, s.name, s.credits FROM curriculum_subjects cs
     JOIN subjects s ON s.id = cs.subject_id WHERE cs.curriculum_id = ? ORDER BY cs.semester_order`,
    [req.params.id]
  );
  res.json({ success: true, subjects: rows });
}));

// ── #59,71,72 Đề cương / Syllabus + duyệt cấp khoa ────────────────────────
router.get('/syllabi', requireAuth, ah(async (req, res) => {
  const { subjectId, status } = req.query;
  let sql = `SELECT sy.*, s.name AS subject_name, s.code AS subject_code FROM syllabi sy
             JOIN subjects s ON s.id = sy.subject_id WHERE 1=1`;
  const params = [];
  if (subjectId) { sql += ' AND sy.subject_id = ?'; params.push(subjectId); }
  if (status) { sql += ' AND sy.status = ?'; params.push(status); }
  sql += ' ORDER BY sy.id DESC';
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, syllabi: rows });
}));

router.post('/syllabi', requireAuth, requireRole('lecturer', 'depthead', 'training'), ah(async (req, res) => {
  const { subjectId, content } = req.body;
  const [result] = await pool.query(
    "INSERT INTO syllabi (subject_id, content, status, submitted_by) VALUES (?, ?, 'pending', ?)",
    [subjectId, content || null, req.user.id]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

// #59 Duyệt đề cương (cấp khoa)
router.post('/syllabi/:id/decide', requireAuth, requireRole('depthead', 'training'), ah(async (req, res) => {
  const { approve, rejectReason } = req.body;
  await pool.query(
    `UPDATE syllabi SET status = ?, approved_by = ?, approved_at = NOW(), reject_reason = ? WHERE id = ?`,
    [approve ? 'approved' : 'rejected', req.user.id, approve ? null : (rejectReason || null), req.params.id]
  );
  await logActivity(req, { action: approve ? 'approve_syllabus' : 'reject_syllabus', entityType: 'syllabus', entityId: Number(req.params.id) });
  res.json({ success: true });
}));

// ── #73,74,75 CLO / PLO / Mapping ─────────────────────────────────────────
router.get('/subjects/:subjectId/clos', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM clos WHERE subject_id = ?', [req.params.subjectId]);
  res.json({ success: true, clos: rows });
}));

router.post('/subjects/:subjectId/clos', requireAuth, requireRole('lecturer', 'depthead', 'training'), ah(async (req, res) => {
  const { code, description } = req.body;
  const [result] = await pool.query('INSERT INTO clos (subject_id, code, description) VALUES (?, ?, ?)', [req.params.subjectId, code, description]);
  res.status(201).json({ success: true, id: result.insertId });
}));

router.get('/majors/:majorId/plos', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM plos WHERE major_id = ?', [req.params.majorId]);
  res.json({ success: true, plos: rows });
}));

router.post('/majors/:majorId/plos', requireAuth, requireRole('depthead', 'training'), ah(async (req, res) => {
  const { code, description } = req.body;
  const [result] = await pool.query('INSERT INTO plos (major_id, code, description) VALUES (?, ?, ?)', [req.params.majorId, code, description]);
  res.status(201).json({ success: true, id: result.insertId });
}));

router.post('/clos/:cloId/map/:ploId', requireAuth, requireRole('depthead', 'training'), ah(async (req, res) => {
  await pool.query('INSERT IGNORE INTO clo_plo_mapping (clo_id, plo_id) VALUES (?, ?)', [req.params.cloId, req.params.ploId]);
  res.json({ success: true });
}));

export default router;
