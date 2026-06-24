import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notifyUsers } from '../utils/notify.js';

const router = Router();

router.get('/', requireAuth, ah(async (req, res) => {
  const { status, requestedBy } = req.query;
  let sql = `SELECT p.*, s.name AS subject_name, u.full_name AS requester_name FROM proposals p
             LEFT JOIN subjects s ON s.id = p.subject_id
             LEFT JOIN users u ON u.id = p.requested_by WHERE 1=1`;
  const params = [];
  if (status) { sql += ' AND p.status = ?'; params.push(status); }
  if (requestedBy) { sql += ' AND p.requested_by = ?'; params.push(requestedBy); }
  sql += ' ORDER BY p.id DESC';
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, proposals: rows });
}));

// Trưởng BM gửi đề xuất mở lớp
router.post('/', requireAuth, requireRole('depthead'), ah(async (req, res) => {
  const { subjectId, requestedClasses, note } = req.body;
  if (!subjectId || !requestedClasses) throw new ApiError(400, 'Thiếu môn học hoặc số lớp đề xuất');
  const [result] = await pool.query(
    `INSERT INTO proposals (type, subject_id, requested_classes, requested_by, note, status)
     VALUES ('open_class', ?, ?, ?, ?, 'pending_training')`,
    [subjectId, requestedClasses, req.user.id, note || null]
  );
  const [[sub]] = await pool.query('SELECT name FROM subjects WHERE id = ?', [subjectId]);
  const [trainers] = await pool.query("SELECT id FROM users WHERE role = 'training' AND status = 'active'");
  await notifyUsers(trainers.map((u) => u.id), `📝 Trưởng BM đề xuất mở ${requestedClasses} lớp "${sub.name}"`, 'proposal');
  res.status(201).json({ success: true, id: result.insertId });
}));

router.post('/:id/approve', requireAuth, requireRole('training', 'admin'), ah(async (req, res) => {
  await pool.query("UPDATE proposals SET status = 'approved', resolved_by = ?, resolved_at = NOW() WHERE id = ?", [req.user.id, req.params.id]);
  const [[p]] = await pool.query(
    `SELECT p.*, s.name AS subject_name FROM proposals p LEFT JOIN subjects s ON s.id = p.subject_id WHERE p.id = ?`,
    [req.params.id]
  );
  await notifyUsers([p.requested_by], `✅ Đề xuất mở lớp "${p.subject_name}" đã được Phòng ĐT duyệt`, 'approved');
  res.json({ success: true });
}));

router.post('/:id/reject', requireAuth, requireRole('training', 'admin'), ah(async (req, res) => {
  const { reason } = req.body;
  await pool.query(
    "UPDATE proposals SET status = 'rejected', resolved_by = ?, resolved_at = NOW(), reject_reason = ? WHERE id = ?",
    [req.user.id, reason || null, req.params.id]
  );
  const [[p]] = await pool.query(
    `SELECT p.*, s.name AS subject_name FROM proposals p LEFT JOIN subjects s ON s.id = p.subject_id WHERE p.id = ?`,
    [req.params.id]
  );
  await notifyUsers([p.requested_by], `❌ Đề xuất mở lớp "${p.subject_name}" bị từ chối: ${reason}`, 'rejected');
  res.json({ success: true });
}));

export default router;
