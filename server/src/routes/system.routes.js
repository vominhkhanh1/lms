import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLog.js';

const router = Router();

// #7 Quản lý vai trò
router.get('/roles', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM roles ORDER BY id');
  res.json({ success: true, roles: rows });
}));

router.post('/roles', requireAuth, requireRole('admin'), ah(async (req, res) => {
  const { code, name, description } = req.body;
  if (!code || !name) throw new ApiError(400, 'Thiếu mã hoặc tên vai trò');
  const [result] = await pool.query(
    'INSERT INTO roles (code, name, description, is_system) VALUES (?, ?, ?, 0)',
    [code, name, description || null]
  );
  await logActivity(req, { action: 'create_role', entityType: 'role', entityId: result.insertId });
  res.status(201).json({ success: true, id: result.insertId });
}));

router.delete('/roles/:id', requireAuth, requireRole('admin'), ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM roles WHERE id = ?', [req.params.id]);
  if (rows[0]?.is_system) throw new ApiError(400, 'Không thể xoá vai trò hệ thống');
  await pool.query('DELETE FROM roles WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

// #8 Quản lý quyền hạn
router.get('/permissions', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM permissions ORDER BY category, id');
  res.json({ success: true, permissions: rows });
}));

router.post('/permissions', requireAuth, requireRole('admin'), ah(async (req, res) => {
  const { code, name, category } = req.body;
  const [result] = await pool.query(
    'INSERT INTO permissions (code, name, category) VALUES (?, ?, ?)',
    [code, name, category || 'general']
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

// #9 Phân quyền chi tiết — gán/bỏ quyền cho 1 vai trò
router.get('/roles/:roleId/permissions', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.* FROM permissions p
     JOIN role_permissions rp ON rp.permission_id = p.id
     WHERE rp.role_id = ?`,
    [req.params.roleId]
  );
  res.json({ success: true, permissions: rows });
}));

router.put('/roles/:roleId/permissions', requireAuth, requireRole('admin'), ah(async (req, res) => {
  const { permissionIds = [] } = req.body; // mảng id quyền — ghi đè toàn bộ
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM role_permissions WHERE role_id = ?', [req.params.roleId]);
    for (const pid of permissionIds) {
      await conn.query('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', [req.params.roleId, pid]);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  await logActivity(req, { action: 'update_role_permissions', entityType: 'role', entityId: Number(req.params.roleId) });
  res.json({ success: true });
}));

// #12 Nhật ký hoạt động
router.get('/activity-logs', requireAuth, requireRole('admin', 'hr', 'principal'), ah(async (req, res) => {
  const { limit = 200, userId, action } = req.query;
  let sql = `SELECT al.*, u.full_name, u.username FROM activity_logs al
             LEFT JOIN users u ON u.id = al.user_id WHERE 1=1`;
  const params = [];
  if (userId) { sql += ' AND al.user_id = ?'; params.push(userId); }
  if (action) { sql += ' AND al.action = ?'; params.push(action); }
  sql += ' ORDER BY al.id DESC LIMIT ?';
  params.push(Number(limit));
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, logs: rows });
}));

// #14-18 Cấu hình hệ thống (website/email/SMS/thông báo) — key-value
router.get('/settings', requireAuth, ah(async (req, res) => {
  const { category } = req.query;
  let sql = 'SELECT * FROM system_settings';
  const params = [];
  if (category) { sql += ' WHERE category = ?'; params.push(category); }
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, settings: rows });
}));

router.put('/settings', requireAuth, requireRole('admin'), ah(async (req, res) => {
  const { items } = req.body; // [{key, value, category}]
  if (!Array.isArray(items)) throw new ApiError(400, 'Dữ liệu không hợp lệ');
  for (const item of items) {
    await pool.query(
      `INSERT INTO system_settings (setting_key, setting_value, category, updated_by)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), category = VALUES(category), updated_by = VALUES(updated_by)`,
      [item.key, item.value, item.category || 'general', req.user.id]
    );
  }
  await logActivity(req, { action: 'update_settings', description: items.map((i) => i.key).join(', ') });
  res.json({ success: true });
}));

// #19 Sao lưu dữ liệu — export toàn bộ bảng "nghiệp vụ chính" ra 1 file JSON thật,
// tải về máy. (KHÔNG dùng mysqldump vì không chắc binary đó có sẵn trên máy chủ)
const BACKUP_TABLES = [
  'users', 'departments', 'majors', 'academic_years', 'student_cohorts', 'student_profiles',
  'subjects', 'class_sections', 'enrollments', 'lessons', 'materials', 'assignments',
  'assignment_submissions', 'question_bank', 'exams', 'exam_results', 'course_grades',
  'announcements', 'notifications', 'proposals',
];

router.get('/backup', requireAuth, requireRole('admin'), ah(async (req, res) => {
  const dump = {};
  for (const table of BACKUP_TABLES) {
    const [rows] = await pool.query(`SELECT * FROM ${table}`);
    dump[table] = rows;
  }
  const json = JSON.stringify({ exportedAt: new Date().toISOString(), tables: dump }, null, 2);
  const fileName = `backup_${Date.now()}.json`;
  const dir = process.env.UPLOAD_DIR || 'uploads';
  const filePath = path.join(dir, 'backups');
  fs.mkdirSync(filePath, { recursive: true });
  fs.writeFileSync(path.join(filePath, fileName), json, 'utf-8');

  await pool.query('INSERT INTO backups (file_name, size_bytes, created_by) VALUES (?, ?, ?)', [fileName, Buffer.byteLength(json), req.user.id]);
  await logActivity(req, { action: 'backup_data', description: fileName });

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.send(json);
}));

// #20 Khôi phục dữ liệu — nhận file JSON đã export ở trên, ghi đè lại từng bảng
// CẨN TRỌNG: việc này XOÁ dữ liệu hiện tại của các bảng trong file rồi chèn lại.
router.post('/restore', requireAuth, requireRole('admin'), ah(async (req, res) => {
  const { tables } = req.body; // { users: [...], subjects: [...], ... }
  if (!tables || typeof tables !== 'object') throw new ApiError(400, 'File backup không hợp lệ');

  const conn = await pool.getConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.beginTransaction();
    for (const table of BACKUP_TABLES) {
      const rows = tables[table];
      if (!Array.isArray(rows)) continue;
      await conn.query(`DELETE FROM ${table}`);
      for (const row of rows) {
        const cols = Object.keys(row);
        if (!cols.length) continue;
        const placeholders = cols.map(() => '?').join(', ');
        await conn.query(
          `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`,
          cols.map((c) => row[c])
        );
      }
    }
    await conn.commit();
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  } catch (err) {
    await conn.rollback();
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    throw err;
  } finally {
    conn.release();
  }
  await logActivity(req, { action: 'restore_data' });
  res.json({ success: true, message: 'Khôi phục dữ liệu thành công' });
}));

export default router;
