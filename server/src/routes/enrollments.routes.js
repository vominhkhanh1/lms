import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notifyUsers } from '../utils/notify.js';

const router = Router();

// Danh sách TOÀN BỘ đăng ký (GV/Trưởng BM/Phòng ĐT lọc theo classSectionId ở client,
// giống cách bản cũ giữ cả mảng enrollments trong bộ nhớ rồi filter)
router.get('/', requireAuth, ah(async (req, res) => {
  const { classSectionId } = req.query;
  let sql = 'SELECT * FROM enrollments WHERE 1=1';
  const params = [];
  if (classSectionId) { sql += ' AND class_section_id = ?'; params.push(classSectionId); }
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, enrollments: rows });
}));

// #87 Xem lịch học / #88 xem số tín chỉ / lịch sử đăng ký của 1 SV
router.get('/student/:studentId', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT en.*, cs.name AS class_name, cs.schedule_text, cs.room, cs.semester, cs.lecturer_id,
            s.code AS subject_code, s.name AS subject_name, s.credits
     FROM enrollments en
     JOIN class_sections cs ON cs.id = en.class_section_id
     JOIN subjects s ON s.id = cs.subject_id
     WHERE en.student_id = ? ORDER BY en.id DESC`,
    [req.params.studentId]
  );
  res.json({ success: true, enrollments: rows });
}));

// #85 Kiểm tra điều kiện tiên quyết trước khi đăng ký
router.get('/check-prerequisites/:studentId/:subjectId', requireAuth, ah(async (req, res) => {
  const { studentId, subjectId } = req.params;
  const [prereqs] = await pool.query('SELECT prerequisite_id FROM subject_prerequisites WHERE subject_id = ?', [subjectId]);
  if (!prereqs.length) return res.json({ success: true, passed: true, missing: [] });

  const [passedRows] = await pool.query(
    `SELECT DISTINCT s.id FROM course_grades cg
     JOIN class_sections cs ON cs.id = cg.class_section_id
     JOIN subjects s ON s.id = cs.subject_id
     WHERE cg.student_id = ? AND cg.status = 'pass'`,
    [studentId]
  );
  const passedIds = new Set(passedRows.map((r) => r.id));
  const missing = prereqs.map((p) => p.prerequisite_id).filter((id) => !passedIds.has(id));
  res.json({ success: true, passed: missing.length === 0, missing });
}));

// #86 Kiểm tra trùng lịch trước khi đăng ký (so sánh schedule_text — đơn giản nhưng có thật)
router.get('/check-schedule-conflict/:studentId/:classSectionId', requireAuth, ah(async (req, res) => {
  const { studentId, classSectionId } = req.params;
  const [[target]] = await pool.query('SELECT schedule_text, semester FROM class_sections WHERE id = ?', [classSectionId]);
  if (!target) throw new ApiError(404, 'Không tìm thấy lớp học phần');

  const [current] = await pool.query(
    `SELECT cs.schedule_text, cs.name FROM enrollments e JOIN class_sections cs ON cs.id = e.class_section_id
     WHERE e.student_id = ? AND e.status = 'enrolled' AND cs.semester = ?`,
    [studentId, target.semester]
  );
  const conflict = current.find((c) => c.schedule_text && target.schedule_text && c.schedule_text === target.schedule_text);
  res.json({ success: true, conflict: conflict ? conflict.name : null });
}));

// #82 Đăng ký môn — TRANSACTION + ROW LOCK thật để chống vượt sĩ số khi
// nhiều SV bấm đăng ký cùng lúc (khác bản localStorage cũ chỉ an toàn trong
// 1 tab trình duyệt, không an toàn giữa nhiều người dùng thật)
router.post('/', requireAuth, requireRole('student'), ah(async (req, res) => {
  const { classSectionId, enrollType } = req.body;
  const studentId = req.user.id;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[cls]] = await conn.query('SELECT * FROM class_sections WHERE id = ? FOR UPDATE', [classSectionId]);
    if (!cls) {
      await conn.rollback();
      return res.json({ success: false, message: 'Lớp học không tồn tại' });
    }
    if (cls.status === 'closed' || cls.status === 'archived') {
      await conn.rollback();
      return res.json({ success: false, message: 'Lớp học đã đóng đăng ký' });
    }
    const [[already]] = await conn.query(
      "SELECT id FROM enrollments WHERE class_section_id = ? AND student_id = ? AND status = 'enrolled'",
      [classSectionId, studentId]
    );
    if (already) {
      await conn.rollback();
      return res.json({ success: false, message: 'Bạn đã đăng ký lớp này rồi' });
    }
    const [[{ cnt }]] = await conn.query(
      "SELECT COUNT(*) AS cnt FROM enrollments WHERE class_section_id = ? AND status = 'enrolled'",
      [classSectionId]
    );
    if (cnt >= cls.capacity) {
      await conn.rollback();
      return res.json({ success: false, message: 'Lớp học đã đủ sinh viên, không thể đăng ký' });
    }

    await conn.query(
      'INSERT INTO enrollments (student_id, class_section_id, enroll_type) VALUES (?, ?, ?)',
      [studentId, classSectionId, enrollType || 'normal']
    );
    const newCount = cnt + 1;
    if (newCount >= cls.capacity) {
      await conn.query("UPDATE class_sections SET status = 'full' WHERE id = ?", [classSectionId]);
    }
    await conn.commit();

    const [[student]] = await pool.query('SELECT full_name FROM users WHERE id = ?', [studentId]);
    const [[sub]] = await pool.query(
      `SELECT s.name FROM subjects s JOIN class_sections cs ON cs.subject_id = s.id WHERE cs.id = ?`,
      [classSectionId]
    );
    const managerIds = [cls.dept_head_id, cls.lecturer_id].filter(Boolean);
    const [admins] = await pool.query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'");
    await notifyUsers([...admins.map((a) => a.id), ...managerIds], `🎓 ${student.full_name} đã đăng ký lớp "${cls.name}" (${sub.name})`, 'enrollment');
    await notifyUsers([studentId], `✅ Đăng ký thành công lớp "${cls.name}" - ${sub.name}`, 'enrollment_confirm');

    res.json({ success: true, message: `Đăng ký thành công lớp ${cls.name}!` });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

// #83 Hủy đăng ký
router.post('/:classSectionId/cancel', requireAuth, requireRole('student'), ah(async (req, res) => {
  const { classSectionId } = req.params;
  const studentId = req.user.id;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[cls]] = await conn.query('SELECT * FROM class_sections WHERE id = ? FOR UPDATE', [classSectionId]);
    if (!cls) { await conn.rollback(); throw new ApiError(404, 'Lớp học không tồn tại'); }

    await conn.query(
      "UPDATE enrollments SET status = 'cancelled' WHERE class_section_id = ? AND student_id = ? AND status = 'enrolled'",
      [classSectionId, studentId]
    );
    const [[{ cnt }]] = await conn.query(
      "SELECT COUNT(*) AS cnt FROM enrollments WHERE class_section_id = ? AND status = 'enrolled'",
      [classSectionId]
    );
    if (cnt < cls.capacity && cls.status === 'full') {
      await conn.query("UPDATE class_sections SET status = 'open' WHERE id = ?", [classSectionId]);
    }
    await conn.commit();

    const [[student]] = await pool.query('SELECT full_name FROM users WHERE id = ?', [studentId]);
    const managerIds = [cls.dept_head_id, cls.lecturer_id].filter(Boolean);
    const [admins] = await pool.query("SELECT id FROM users WHERE role = 'admin'");
    await notifyUsers([...admins.map((a) => a.id), ...managerIds], `⚠️ ${student.full_name} đã hủy đăng ký lớp "${cls.name}"`, 'unenroll');

    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

// #93 Đăng ký thực tập
router.post('/internships', requireAuth, requireRole('student'), ah(async (req, res) => {
  const { companyName, mentorName, startDate, endDate } = req.body;
  if (!companyName) throw new ApiError(400, 'Thiếu tên công ty thực tập');
  const [result] = await pool.query(
    'INSERT INTO internships (student_id, company_name, mentor_name, start_date, end_date) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, companyName, mentorName || null, startDate || null, endDate || null]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

router.get('/internships/mine', requireAuth, requireRole('student'), ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM internships WHERE student_id = ? ORDER BY id DESC', [req.user.id]);
  res.json({ success: true, internships: rows });
}));

// #94 Đăng ký đồ án
router.post('/capstone', requireAuth, requireRole('student'), ah(async (req, res) => {
  const { title, supervisorId } = req.body;
  if (!title) throw new ApiError(400, 'Thiếu tên đề tài');
  const [result] = await pool.query(
    'INSERT INTO capstone_projects (student_id, title, supervisor_id) VALUES (?, ?, ?)',
    [req.user.id, title, supervisorId || null]
  );
  if (supervisorId) await notifyUsers([supervisorId], `🎓 Có sinh viên đăng ký đồ án "${title}" do bạn hướng dẫn`, 'assignment');
  res.status(201).json({ success: true, id: result.insertId });
}));

router.get('/capstone/mine', requireAuth, requireRole('student'), ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM capstone_projects WHERE student_id = ? ORDER BY id DESC', [req.user.id]);
  res.json({ success: true, capstoneProjects: rows });
}));

export default router;
