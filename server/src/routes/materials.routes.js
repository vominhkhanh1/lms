import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { makeUploader, detectMaterialType } from '../middleware/upload.js';

const router = Router();
const upload = makeUploader('materials');

// #117 Thư viện số: classSectionId rỗng = tài liệu chung toàn trường
router.get('/', requireAuth, ah(async (req, res) => {
  const { classSectionId, category } = req.query;
  let sql = "SELECT * FROM materials WHERE status = 'active'";
  const params = [];
  if (classSectionId) { sql += ' AND class_section_id = ?'; params.push(classSectionId); }
  if (category) { sql += ' AND category = ?'; params.push(category); }
  sql += ' ORDER BY id DESC';
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, materials: rows });
}));

// #111-115 Upload PDF/Video/Slide/Audio/Ebook — file thật, lưu trong server/uploads/materials
router.post('/', requireAuth, requireRole('lecturer', 'admin', 'training'), upload.single('file'), ah(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Chưa chọn file để upload');
  const { title, classSectionId, category, maxDownloads } = req.body;
  const fileType = detectMaterialType(req.file.originalname);
  const [result] = await pool.query(
    `INSERT INTO materials (class_section_id, title, file_type, file_path, file_size_bytes, category, uploaded_by, max_downloads)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [classSectionId || null, title || req.file.originalname, fileType, req.file.path, req.file.size, category || null, req.user.id, maxDownloads || null]
  );
  res.status(201).json({ success: true, id: result.insertId, fileType });
}));

// #120 Theo dõi lượt xem
router.post('/:id/view', requireAuth, ah(async (req, res) => {
  await pool.query('UPDATE materials SET view_count = view_count + 1 WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

// #118,119 Tải xuống — kiểm tra giới hạn lượt tải trước khi cho phép
router.get('/:id/download', requireAuth, ah(async (req, res) => {
  const [[mat]] = await pool.query('SELECT * FROM materials WHERE id = ?', [req.params.id]);
  if (!mat) throw new ApiError(404, 'Không tìm thấy tài liệu');
  if (mat.max_downloads != null && mat.download_count >= mat.max_downloads) {
    throw new ApiError(403, 'Tài liệu đã đạt giới hạn số lượt tải');
  }
  if (!fs.existsSync(mat.file_path)) throw new ApiError(404, 'File không còn trên server');

  await pool.query('UPDATE materials SET download_count = download_count + 1 WHERE id = ?', [req.params.id]);
  res.download(path.resolve(mat.file_path), mat.title);
}));

// #118 Chia sẻ tài liệu — tạo link chia sẻ có token riêng (truy cập không cần đăng nhập)
router.post('/:id/share', requireAuth, requireRole('lecturer', 'admin'), ah(async (req, res) => {
  const token = crypto.randomBytes(16).toString('hex');
  await pool.query('UPDATE materials SET is_shared = 1, share_token = ? WHERE id = ?', [token, req.params.id]);
  res.json({ success: true, shareToken: token });
}));

router.get('/shared/:token', ah(async (req, res) => {
  const [[mat]] = await pool.query("SELECT * FROM materials WHERE share_token = ? AND is_shared = 1", [req.params.token]);
  if (!mat) throw new ApiError(404, 'Link chia sẻ không hợp lệ hoặc đã bị tắt');
  await pool.query('UPDATE materials SET download_count = download_count + 1 WHERE id = ?', [mat.id]);
  res.download(path.resolve(mat.file_path), mat.title);
}));

// #116 Phân loại tài liệu
router.put('/:id/category', requireAuth, requireRole('lecturer', 'admin'), ah(async (req, res) => {
  await pool.query('UPDATE materials SET category = ? WHERE id = ?', [req.body.category, req.params.id]);
  res.json({ success: true });
}));

router.delete('/:id', requireAuth, requireRole('lecturer', 'admin'), ah(async (req, res) => {
  await pool.query("UPDATE materials SET status = 'archived' WHERE id = ?", [req.params.id]);
  res.json({ success: true });
}));

export default router;
