import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notifyUsers } from '../utils/notify.js';

const router = Router();

router.get('/announcements', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM announcements ORDER BY is_pinned DESC, id DESC');
  // Trả TOÀN BỘ thông báo (không lọc role ở server) — Announcements.jsx tự lọc
  // theo targetRoles ở client (admin/training cần thấy cả thông báo không
  // gửi cho vai trò của họ để còn quản lý/xoá/ghim được)
  const mapped = rows.map((a) => ({ ...a, targetRoles: a.target_roles ? a.target_roles.split(',') : null }));
  res.json({ success: true, announcements: mapped });
}));

router.post('/announcements', requireAuth, requireRole('admin', 'training'), ah(async (req, res) => {
  const { title, content, type, targetRoles } = req.body;
  const targetRolesCsv = Array.isArray(targetRoles) && targetRoles.length ? targetRoles.join(',') : null;
  const [result] = await pool.query(
    'INSERT INTO announcements (title, content, type, target_roles, created_by) VALUES (?, ?, ?, ?, ?)',
    [title, content, type || 'general', targetRolesCsv, req.user.id]
  );

  let targets;
  if (targetRolesCsv) {
    const [rows] = await pool.query("SELECT id FROM users WHERE status = 'active' AND FIND_IN_SET(role, ?)", [targetRolesCsv]);
    targets = rows.map((r) => r.id);
  } else {
    const [rows] = await pool.query("SELECT id FROM users WHERE status = 'active'");
    targets = rows.map((r) => r.id);
  }
  await notifyUsers(targets, `📢 Thông báo mới: "${title}"`, 'announcement');

  res.status(201).json({ success: true, id: result.insertId });
}));

router.delete('/announcements/:id', requireAuth, requireRole('admin', 'training'), ah(async (req, res) => {
  await pool.query('DELETE FROM announcements WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

router.put('/announcements/:id/toggle-pin', requireAuth, requireRole('admin', 'training'), ah(async (req, res) => {
  await pool.query('UPDATE announcements SET is_pinned = NOT is_pinned WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

// ── Thông báo cá nhân (chuông thông báo) ──────────────────────────────────
router.get('/notifications', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 100', [req.user.id]);
  res.json({ success: true, notifications: rows });
}));

router.put('/notifications/:id/read', requireAuth, ah(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ success: true });
}));

router.put('/notifications/read-all', requireAuth, ah(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
  res.json({ success: true });
}));

export default router;
