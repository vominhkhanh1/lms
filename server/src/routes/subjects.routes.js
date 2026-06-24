import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLog.js';
import { notifyUsers } from '../utils/notify.js';

const router = Router();

router.get('/', requireAuth, ah(async (req, res) => {
  const { status } = req.query;
  let sql = 'SELECT * FROM subjects WHERE is_active = 1';
  const params = [];
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY id DESC';
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, subjects: rows });
}));

router.get('/:id', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM subjects WHERE id = ?', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Không tìm thấy môn học');
  const [prereqs] = await pool.query(
    `SELECT sp.prerequisite_id AS id, s.code, s.name FROM subject_prerequisites sp
     JOIN subjects s ON s.id = sp.prerequisite_id WHERE sp.subject_id = ?`,
    [req.params.id]
  );
  res.json({ success: true, subject: { ...rows[0], prerequisites: prereqs } });
}));

// Trưởng BM đề xuất môn học mới → status='pending_training', báo Phòng ĐT
router.post('/', requireAuth, requireRole('depthead', 'training', 'admin'), ah(async (req, res) => {
  const { code, name, credits, description, groupId, departmentId } = req.body;
  if (!code || !name || !credits) throw new ApiError(400, 'Thiếu mã môn / tên môn / số tín chỉ');

  const [result] = await pool.query(
    `INSERT INTO subjects (code, name, credits, description, group_id, department_id, status, created_by, proposed_by)
     VALUES (?, ?, ?, ?, ?, ?, 'pending_training', ?, ?)`,
    [code, name, credits, description || null, groupId || null, departmentId || null, req.user.id, req.user.id]
  );

  const [trainers] = await pool.query("SELECT id FROM users WHERE role = 'training' AND status = 'active'");
  await notifyUsers(trainers.map((u) => u.id), `📝 Trưởng Bộ Môn đề xuất môn học mới: "${name}" cần xem xét`, 'proposal');
  await logActivity(req, { action: 'propose_subject', entityType: 'subject', entityId: result.insertId, description: name });

  res.status(201).json({ success: true, id: result.insertId });
}));

router.put('/:id', requireAuth, requireRole('depthead', 'training', 'admin'), ah(async (req, res) => {
  const { name, credits, description, groupId } = req.body;
  await pool.query(
    `UPDATE subjects SET name = COALESCE(?, name), credits = COALESCE(?, credits),
     description = COALESCE(?, description), group_id = ? WHERE id = ?`,
    [name, credits, description, groupId ?? null, req.params.id]
  );
  res.json({ success: true });
}));

router.delete('/:id', requireAuth, requireRole('training', 'admin'), ah(async (req, res) => {
  await pool.query('UPDATE subjects SET is_active = 0 WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

// Phòng ĐT gửi lên Hiệu trưởng: pending_training → pending_principal
router.post('/:id/submit-to-principal', requireAuth, requireRole('training', 'admin'), ah(async (req, res) => {
  await pool.query("UPDATE subjects SET status = 'pending_principal' WHERE id = ?", [req.params.id]);
  const [[sub]] = await pool.query('SELECT * FROM subjects WHERE id = ?', [req.params.id]);
  const [principals] = await pool.query("SELECT id FROM users WHERE role = 'principal' AND status = 'active'");
  await notifyUsers(principals.map((u) => u.id), `📋 Môn học mới "${sub.name}" cần Hiệu Trưởng phê duyệt`, 'approval_needed');
  res.json({ success: true });
}));

// Hiệu trưởng phê duyệt
router.post('/:id/approve', requireAuth, requireRole('principal'), ah(async (req, res) => {
  await pool.query("UPDATE subjects SET status = 'approved', reject_reason = NULL WHERE id = ?", [req.params.id]);
  const [[sub]] = await pool.query('SELECT * FROM subjects WHERE id = ?', [req.params.id]);
  const [trainers] = await pool.query("SELECT id FROM users WHERE role = 'training' AND status = 'active'");
  const targets = [...trainers.map((u) => u.id), sub.proposed_by];
  await notifyUsers(targets, `✅ Môn học "${sub.name}" đã được Hiệu Trưởng phê duyệt`, 'approved');
  await logActivity(req, { action: 'approve_subject', entityType: 'subject', entityId: Number(req.params.id) });
  res.json({ success: true });
}));

// Hiệu trưởng từ chối
router.post('/:id/reject', requireAuth, requireRole('principal'), ah(async (req, res) => {
  const { reason } = req.body;
  await pool.query("UPDATE subjects SET status = 'rejected', reject_reason = ? WHERE id = ?", [reason || null, req.params.id]);
  const [[sub]] = await pool.query('SELECT * FROM subjects WHERE id = ?', [req.params.id]);
  const [trainers] = await pool.query("SELECT id FROM users WHERE role = 'training' AND status = 'active'");
  const targets = [...trainers.map((u) => u.id), sub.proposed_by];
  await notifyUsers(targets, `❌ Môn học "${sub.name}" bị Hiệu Trưởng từ chối: ${reason}`, 'rejected');
  await logActivity(req, { action: 'reject_subject', entityType: 'subject', entityId: Number(req.params.id), description: reason });
  res.json({ success: true });
}));

// #70 Điều kiện tiên quyết
router.post('/:id/prerequisites', requireAuth, requireRole('training', 'depthead', 'admin'), ah(async (req, res) => {
  const { prerequisiteId } = req.body;
  await pool.query('INSERT IGNORE INTO subject_prerequisites (subject_id, prerequisite_id) VALUES (?, ?)', [req.params.id, prerequisiteId]);
  res.json({ success: true });
}));

router.delete('/:id/prerequisites/:prereqId', requireAuth, requireRole('training', 'depthead', 'admin'), ah(async (req, res) => {
  await pool.query('DELETE FROM subject_prerequisites WHERE subject_id = ? AND prerequisite_id = ?', [req.params.id, req.params.prereqId]);
  res.json({ success: true });
}));

// #76 Nhóm học phần
router.get('/groups/all', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM subject_groups');
  res.json({ success: true, groups: rows });
}));

router.post('/groups/all', requireAuth, requireRole('training', 'admin'), ah(async (req, res) => {
  const { name, description } = req.body;
  const [result] = await pool.query('INSERT INTO subject_groups (name, description) VALUES (?, ?)', [name, description || null]);
  res.status(201).json({ success: true, id: result.insertId });
}));

export default router;
