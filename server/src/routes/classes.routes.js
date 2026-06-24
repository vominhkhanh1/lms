import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLog.js';
import { notifyUsers } from '../utils/notify.js';

const router = Router();

const LIST_SQL = `
  SELECT cs.*, s.name AS subject_name, s.code AS subject_code, s.credits,
         u.full_name AS lecturer_name,
         (SELECT COUNT(*) FROM enrollments e WHERE e.class_section_id = cs.id AND e.status = 'enrolled') AS enrolled
  FROM class_sections cs
  JOIN subjects s ON s.id = cs.subject_id
  LEFT JOIN users u ON u.id = cs.lecturer_id
`;

router.get('/', requireAuth, ah(async (req, res) => {
  const { status, lecturerId, subjectId } = req.query;
  let sql = LIST_SQL + ' WHERE 1=1';
  const params = [];
  if (status) { sql += ' AND cs.status = ?'; params.push(status); }
  if (lecturerId) { sql += ' AND cs.lecturer_id = ?'; params.push(lecturerId); }
  if (subjectId) { sql += ' AND cs.subject_id = ?'; params.push(subjectId); }
  sql += ' ORDER BY cs.id DESC';
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, classSections: rows });
}));

router.get('/:id', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(LIST_SQL + ' WHERE cs.id = ?', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Không tìm thấy lớp học phần');
  res.json({ success: true, classSection: rows[0] });
}));

// #77 Mở lớp học phần (Phòng ĐT tạo)
router.post('/', requireAuth, requireRole('training', 'admin'), ah(async (req, res) => {
  const { subjectId, name, capacity, scheduleText, room, semester, startDate, endDate, deptHeadId } = req.body;
  if (!subjectId || !name || !semester) throw new ApiError(400, 'Thiếu thông tin lớp học phần');
  const [result] = await pool.query(
    `INSERT INTO class_sections (subject_id, name, capacity, schedule_text, room, semester, start_date, end_date, dept_head_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval')`,
    [subjectId, name, capacity || 40, scheduleText || null, room || null, semester, startDate || null, endDate || null, deptHeadId || null]
  );
  if (deptHeadId) {
    const [[sub]] = await pool.query('SELECT name FROM subjects WHERE id = ?', [subjectId]);
    await notifyUsers([deptHeadId], `🏫 Lớp mới "${name}" (${sub?.name}) đã được tạo, bạn là người quản lý`, 'info');
  }
  await logActivity(req, { action: 'create_class_section', entityType: 'class_section', entityId: result.insertId, description: name });
  res.status(201).json({ success: true, id: result.insertId });
}));

// #79 Duyệt lớp học phần (Trưởng BM/Phòng ĐT duyệt mở chính thức)
router.post('/:id/approve', requireAuth, requireRole('depthead', 'training', 'admin'), ah(async (req, res) => {
  await pool.query("UPDATE class_sections SET status = 'open' WHERE id = ?", [req.params.id]);
  await logActivity(req, { action: 'approve_class_section', entityType: 'class_section', entityId: Number(req.params.id) });
  res.json({ success: true });
}));

// Gán giảng viên (#51 Phân công giảng dạy)
router.post('/:id/assign-lecturer', requireAuth, requireRole('depthead', 'admin'), ah(async (req, res) => {
  const { lecturerId } = req.body;
  await pool.query('UPDATE class_sections SET lecturer_id = ? WHERE id = ?', [lecturerId, req.params.id]);
  const [[cls]] = await pool.query(LIST_SQL + ' WHERE cs.id = ?', [req.params.id]);
  await notifyUsers([lecturerId], `📚 Bạn được phân công giảng dạy lớp "${cls.name}" - Môn: ${cls.subject_name}`, 'assignment');
  await logActivity(req, { action: 'assign_lecturer', entityType: 'class_section', entityId: Number(req.params.id) });
  res.json({ success: true });
}));

// #96 Lớp học online — GV tự dán link Zoom/Meet (không tạo phòng họp thật)
router.put('/:id/meeting-link', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { meetingLink } = req.body;
  await pool.query('UPDATE class_sections SET meeting_link = ? WHERE id = ? AND lecturer_id = ?', [meetingLink, req.params.id, req.user.id]);
  res.json({ success: true });
}));

// Trọng số điểm quá trình/giữa kỳ/cuối kỳ (#149-151)
router.put('/:id/grade-weights', requireAuth, requireRole('lecturer', 'training', 'admin'), ah(async (req, res) => {
  const { processWeight, midtermWeight, finalWeight } = req.body;
  const sum = Number(processWeight) + Number(midtermWeight) + Number(finalWeight);
  if (Math.abs(sum - 1) > 0.01) throw new ApiError(400, 'Tổng 3 trọng số phải bằng 1 (100%)');
  await pool.query(
    'UPDATE class_sections SET process_weight = ?, midterm_weight = ?, final_weight = ? WHERE id = ?',
    [processWeight, midtermWeight, finalWeight, req.params.id]
  );
  res.json({ success: true });
}));

// #78 Đóng lớp học phần
router.post('/:id/close', requireAuth, requireRole('lecturer', 'training', 'admin'), ah(async (req, res) => {
  await pool.query("UPDATE class_sections SET status = 'closed' WHERE id = ?", [req.params.id]);
  res.json({ success: true });
}));

// #110 Lưu trữ lớp học
router.post('/:id/archive', requireAuth, requireRole('training', 'admin'), ah(async (req, res) => {
  await pool.query("UPDATE class_sections SET status = 'archived' WHERE id = ?", [req.params.id]);
  res.json({ success: true });
}));

// #97 Danh sách lớp (roster)
router.get('/:id/roster', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT e.*, u.full_name, u.email, sp.student_code FROM enrollments e
     JOIN users u ON u.id = e.student_id
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE e.class_section_id = ? AND e.status = 'enrolled'
     ORDER BY u.full_name`,
    [req.params.id]
  );
  res.json({ success: true, roster: rows });
}));

// #109 Ghi chú lớp học (riêng tư GV)
router.get('/:id/notes', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM class_notes WHERE class_section_id = ? AND lecturer_id = ? ORDER BY id DESC', [req.params.id, req.user.id]);
  res.json({ success: true, notes: rows });
}));

router.post('/:id/notes', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { content } = req.body;
  const [result] = await pool.query('INSERT INTO class_notes (class_section_id, lecturer_id, content) VALUES (?, ?, ?)', [req.params.id, req.user.id, content]);
  res.status(201).json({ success: true, id: result.insertId });
}));

export default router;
