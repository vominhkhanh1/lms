import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notifyUsers } from '../utils/notify.js';

const router = Router();

// Toàn bộ bài giảng (giống mảng phẳng db.lessons bản cũ)
router.get('/', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM lessons ORDER BY class_section_id, sort_order, id');
  res.json({ success: true, lessons: rows });
}));

router.get('/class/:classSectionId', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM lessons WHERE class_section_id = ? ORDER BY sort_order, id', [req.params.classSectionId]);
  res.json({ success: true, lessons: rows });
}));

router.post('/', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { classSectionId, title, content, fileUrl, sortOrder } = req.body;
  const [result] = await pool.query(
    'INSERT INTO lessons (class_section_id, title, content, file_url, sort_order) VALUES (?, ?, ?, ?, ?)',
    [classSectionId, title, content || null, fileUrl || null, sortOrder || 1]
  );

  const [enrolled] = await pool.query("SELECT student_id FROM enrollments WHERE class_section_id = ? AND status = 'enrolled'", [classSectionId]);
  const [[cls]] = await pool.query('SELECT name FROM class_sections WHERE id = ?', [classSectionId]);
  await notifyUsers(enrolled.map((e) => e.student_id), `📖 Bài giảng mới: "${title}" trong lớp ${cls?.name}`, 'new_lesson');

  res.status(201).json({ success: true, id: result.insertId });
}));

router.put('/:id', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { title, content, fileUrl, sortOrder } = req.body;
  await pool.query(
    'UPDATE lessons SET title = COALESCE(?, title), content = COALESCE(?, content), file_url = ?, sort_order = COALESCE(?, sort_order) WHERE id = ?',
    [title, content, fileUrl ?? null, sortOrder, req.params.id]
  );
  res.json({ success: true });
}));

router.delete('/:id', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  await pool.query('DELETE FROM lessons WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

export default router;
