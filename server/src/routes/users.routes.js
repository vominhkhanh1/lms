import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLog.js';

const router = Router();
function publicUser(row) {
  if (!row) return null;
  const { password_hash, ...rest } = row;
  return rest;
}

// #6 Quản lý tài khoản — danh sách (lọc theo role nếu truyền ?role=)
router.get('/', requireAuth, ah(async (req, res) => {
  const { role } = req.query;
  let sql = `SELECT u.*, sp.student_code, c.name AS cohort_name FROM users u
             LEFT JOIN student_profiles sp ON sp.user_id = u.id
             LEFT JOIN student_cohorts c ON c.id = sp.cohort_id`;
  const params = [];
  if (role) {
    sql += ' WHERE u.role = ?';
    params.push(role);
  }
  sql += ' ORDER BY u.id DESC';
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, users: rows.map(publicUser) });
}));

// Thêm sinh viên/giảng viên/bất kỳ role nào (admin tạo HR/Hiệu trưởng, HR tạo còn lại)
router.post('/', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  const { fullName, username, email, phone, password, role, department, studentId, avatar } = req.body;
  if (!fullName || !username || !password || !role) {
    throw new ApiError(400, 'Thiếu thông tin bắt buộc (họ tên / tài khoản / mật khẩu / vai trò)');
  }
  const [existing] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
  if (existing.length) throw new ApiError(409, 'Tên đăng nhập đã tồn tại');

  const hash = await bcrypt.hash(password, 10);
  const [result] = await pool.query(
    `INSERT INTO users (username, password_hash, full_name, role, email, phone, avatar_base64, department_label)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [username, hash, fullName, role, email || null, phone || null, avatar || null, department || null]
  );
  const newId = result.insertId;

  if (role === 'student') {
    await pool.query(
      'INSERT INTO student_profiles (user_id, student_code) VALUES (?, ?)',
      [newId, studentId || `SV${String(newId).padStart(6, '0')}`]
    );
  }
  if (role === 'lecturer' || role === 'depthead') {
    await pool.query(
      'INSERT INTO lecturer_profiles (user_id, lecturer_code) VALUES (?, ?)',
      [newId, `GV${String(newId).padStart(6, '0')}`]
    );
  }

  const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [newId]);
  await logActivity(req, { action: 'create_user', entityType: 'user', entityId: newId, description: `Tạo tài khoản ${username} (${role})` });
  res.status(201).json({ success: true, user: publicUser(rows[0]) });
}));

// Sửa user (thông tin cơ bản, đổi status active/inactive/locked)
router.put('/:id', requireAuth, ah(async (req, res) => {
  const { id } = req.params;
  // Cho phép tự sửa hồ sơ của mình, hoặc admin/hr sửa người khác
  if (Number(id) !== req.user.id && !['admin', 'hr'].includes(req.user.role)) {
    throw new ApiError(403, 'Bạn không có quyền sửa tài khoản này');
  }
  const allowed = ['full_name', 'email', 'phone', 'department_label', 'status', 'avatar_base64'];
  const map = { fullName: 'full_name', department: 'department_label', avatar: 'avatar_base64' };
  const sets = [];
  const params = [];
  for (const [key, val] of Object.entries(req.body)) {
    const col = map[key] || key;
    if (allowed.includes(col)) {
      sets.push(`${col} = ?`);
      params.push(val);
    }
  }
  if (!sets.length) throw new ApiError(400, 'Không có dữ liệu để cập nhật');
  params.push(id);
  await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);
  const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [id]);
  await logActivity(req, { action: 'update_user', entityType: 'user', entityId: Number(id) });
  res.json({ success: true, user: publicUser(rows[0]) });
}));

// #10,11 Khóa / Mở khóa tài khoản (xoá = soft-delete giống bản cũ, không xoá thật)
router.delete('/:id', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  await pool.query("UPDATE users SET status = 'inactive' WHERE id = ?", [req.params.id]);
  await logActivity(req, { action: 'deactivate_user', entityType: 'user', entityId: Number(req.params.id) });
  res.json({ success: true });
}));

router.post('/:id/lock', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  await pool.query("UPDATE users SET status = 'locked' WHERE id = ?", [req.params.id]);
  await logActivity(req, { action: 'lock_user', entityType: 'user', entityId: Number(req.params.id) });
  res.json({ success: true });
}));

router.post('/:id/unlock', requireAuth, requireRole('admin', 'hr'), ah(async (req, res) => {
  await pool.query("UPDATE users SET status = 'active' WHERE id = ?", [req.params.id]);
  await logActivity(req, { action: 'unlock_user', entityType: 'user', entityId: Number(req.params.id) });
  res.json({ success: true });
}));

// Cập nhật avatar riêng (giữ API cũ cho gọn vì Profile.jsx gọi riêng)
router.put('/:id/avatar', requireAuth, ah(async (req, res) => {
  if (Number(req.params.id) !== req.user.id && !['admin', 'hr'].includes(req.user.role)) {
    throw new ApiError(403, 'Không có quyền');
  }
  const { avatar } = req.body;
  await pool.query('UPDATE users SET avatar_base64 = ? WHERE id = ?', [avatar, req.params.id]);
  res.json({ success: true });
}));

export default router;
