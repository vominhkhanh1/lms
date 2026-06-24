import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// #104,105 Diễn đàn
router.get('/threads/class/:classSectionId', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT t.*, u.full_name AS creator_name,
            (SELECT COUNT(*) FROM forum_posts p WHERE p.thread_id = t.id) AS post_count
     FROM forum_threads t JOIN users u ON u.id = t.created_by
     WHERE t.class_section_id = ? ORDER BY t.is_pinned DESC, t.id DESC`,
    [req.params.classSectionId]
  );
  res.json({ success: true, threads: rows });
}));

router.post('/threads', requireAuth, ah(async (req, res) => {
  const { classSectionId, title } = req.body;
  const [result] = await pool.query('INSERT INTO forum_threads (class_section_id, title, created_by) VALUES (?, ?, ?)', [classSectionId, title, req.user.id]);
  res.status(201).json({ success: true, id: result.insertId });
}));

router.get('/threads/:id/posts', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.*, u.full_name, u.role, u.avatar_base64 FROM forum_posts p JOIN users u ON u.id = p.user_id
     WHERE p.thread_id = ? ORDER BY p.id`,
    [req.params.id]
  );
  res.json({ success: true, posts: rows });
}));

router.post('/threads/:id/posts', requireAuth, ah(async (req, res) => {
  const { content } = req.body;
  const [result] = await pool.query('INSERT INTO forum_posts (thread_id, user_id, content) VALUES (?, ?, ?)', [req.params.id, req.user.id, content]);
  res.status(201).json({ success: true, id: result.insertId });
}));

router.put('/threads/:id/pin', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  await pool.query('UPDATE forum_threads SET is_pinned = NOT is_pinned WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

// #106 Nhóm học tập
router.get('/study-groups/class/:classSectionId', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT sg.*, (SELECT COUNT(*) FROM study_group_members m WHERE m.study_group_id = sg.id) AS member_count
     FROM study_groups sg WHERE sg.class_section_id = ?`,
    [req.params.classSectionId]
  );
  res.json({ success: true, studyGroups: rows });
}));

router.post('/study-groups', requireAuth, ah(async (req, res) => {
  const { classSectionId, name } = req.body;
  const [result] = await pool.query('INSERT INTO study_groups (class_section_id, name, created_by) VALUES (?, ?, ?)', [classSectionId, name, req.user.id]);
  await pool.query('INSERT INTO study_group_members (study_group_id, student_id) VALUES (?, ?)', [result.insertId, req.user.id]);
  res.status(201).json({ success: true, id: result.insertId });
}));

router.post('/study-groups/:id/join', requireAuth, requireRole('student'), ah(async (req, res) => {
  await pool.query('INSERT IGNORE INTO study_group_members (study_group_id, student_id) VALUES (?, ?)', [req.params.id, req.user.id]);
  res.json({ success: true });
}));

router.get('/study-groups/:id/members', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id, u.full_name FROM study_group_members m JOIN users u ON u.id = m.student_id WHERE m.study_group_id = ?`,
    [req.params.id]
  );
  res.json({ success: true, members: rows });
}));

export default router;
