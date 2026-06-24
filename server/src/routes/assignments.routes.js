import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { makeUploader } from '../middleware/upload.js';
import { checkSimilarity } from '../utils/similarity.js';
import { notifyUsers } from '../utils/notify.js';

const router = Router();
const upload = makeUploader('assignments');

router.get('/class/:classSectionId', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM assignments WHERE class_section_id = ? ORDER BY id DESC', [req.params.classSectionId]);
  res.json({ success: true, assignments: rows });
}));

// #121,124,125 Tạo bài tập (kèm hạn nộp + file đề bài)
router.post('/', requireAuth, requireRole('lecturer'), upload.single('file'), ah(async (req, res) => {
  const { classSectionId, title, description, dueAt, maxScore, allowLate } = req.body;
  if (!classSectionId || !title) throw new ApiError(400, 'Thiếu lớp học hoặc tên bài tập');
  const [result] = await pool.query(
    `INSERT INTO assignments (class_section_id, title, description, attachment_path, due_at, max_score, allow_late, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [classSectionId, title, description || null, req.file?.path || null, dueAt || null, maxScore || 10, allowLate ? 1 : 0, req.user.id]
  );
  const [enrolled] = await pool.query("SELECT student_id FROM enrollments WHERE class_section_id = ? AND status = 'enrolled'", [classSectionId]);
  await notifyUsers(enrolled.map((e) => e.student_id), `📝 Bài tập mới: "${title}"`, 'new_assignment');
  res.status(201).json({ success: true, id: result.insertId });
}));

router.put('/:id', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { title, description, dueAt, maxScore, allowLate, status } = req.body;
  await pool.query(
    `UPDATE assignments SET title = COALESCE(?, title), description = COALESCE(?, description),
     due_at = COALESCE(?, due_at), max_score = COALESCE(?, max_score), allow_late = COALESCE(?, allow_late),
     status = COALESCE(?, status) WHERE id = ?`,
    [title, description, dueAt, maxScore, allowLate, status, req.params.id]
  );
  res.json({ success: true });
}));

router.delete('/:id', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  await pool.query('DELETE FROM assignments WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

// #126 Nộp bài online + #130 tự động kiểm tra trùng lặp với các bài đã nộp khác
router.post('/:id/submit', requireAuth, requireRole('student'), upload.single('file'), ah(async (req, res) => {
  const assignmentId = req.params.id;
  const { submittedText } = req.body;
  const [[assignment]] = await pool.query('SELECT * FROM assignments WHERE id = ?', [assignmentId]);
  if (!assignment) throw new ApiError(404, 'Bài tập không tồn tại');

  const isLate = assignment.due_at ? new Date() > new Date(assignment.due_at) : false;
  if (isLate && !assignment.allow_late) throw new ApiError(400, 'Đã hết hạn nộp bài');

  await pool.query(
    `INSERT INTO assignment_submissions (assignment_id, student_id, submitted_text, file_path, is_late)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE submitted_text = VALUES(submitted_text), file_path = VALUES(file_path),
       is_late = VALUES(is_late), submitted_at = NOW(), score = NULL, feedback = NULL`,
    [assignmentId, req.user.id, submittedText || null, req.file?.path || null, isLate ? 1 : 0]
  );

  // #130 So khớp với các bài nộp khác cùng assignment (chỉ khi có nộp text)
  if (submittedText) {
    const [others] = await pool.query(
      'SELECT id, submitted_text FROM assignment_submissions WHERE assignment_id = ? AND student_id != ? AND submitted_text IS NOT NULL',
      [assignmentId, req.user.id]
    );
    const result = checkSimilarity(submittedText, others.map((o) => ({ id: o.id, text: o.submitted_text })));
    await pool.query(
      'UPDATE assignment_submissions SET similarity_score = ?, similarity_with = ? WHERE assignment_id = ? AND student_id = ?',
      [result.score, result.id, assignmentId, req.user.id]
    );
  }

  res.json({ success: true, message: isLate ? 'Nộp bài thành công (nộp muộn)' : 'Nộp bài thành công' });
}));

router.get('/:id/submissions', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT sub.*, u.full_name, sp.student_code FROM assignment_submissions sub
     JOIN users u ON u.id = sub.student_id
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE sub.assignment_id = ? ORDER BY sub.submitted_at DESC`,
    [req.params.id]
  );
  res.json({ success: true, submissions: rows });
}));

router.get('/:id/my-submission', requireAuth, requireRole('student'), ah(async (req, res) => {
  const [[row]] = await pool.query('SELECT * FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?', [req.params.id, req.user.id]);
  res.json({ success: true, submission: row || null });
}));

// #127,128 Chấm bài + nhận xét
router.post('/submissions/:submissionId/grade', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { score, feedback } = req.body;
  await pool.query(
    'UPDATE assignment_submissions SET score = ?, feedback = ?, graded_by = ?, graded_at = NOW() WHERE id = ?',
    [score, feedback || null, req.user.id, req.params.submissionId]
  );
  const [[sub]] = await pool.query('SELECT student_id, assignment_id FROM assignment_submissions WHERE id = ?', [req.params.submissionId]);
  if (sub) {
    const [[a]] = await pool.query('SELECT title FROM assignments WHERE id = ?', [sub.assignment_id]);
    await notifyUsers([sub.student_id], `📩 Bài tập "${a?.title}" đã được chấm: ${score} điểm`, 'graded');
  }
  res.json({ success: true });
}));

// #129 Rubric
router.post('/:id/rubric', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { title, criteria } = req.body; // criteria: [{name, maxPoints}]
  const [result] = await pool.query('INSERT INTO rubrics (assignment_id, title) VALUES (?, ?)', [req.params.id, title || 'Rubric chấm điểm']);
  const rubricId = result.insertId;
  for (let i = 0; i < (criteria || []).length; i++) {
    await pool.query(
      'INSERT INTO rubric_criteria (rubric_id, name, max_points, sort_order) VALUES (?, ?, ?, ?)',
      [rubricId, criteria[i].name, criteria[i].maxPoints, i + 1]
    );
  }
  res.status(201).json({ success: true, id: rubricId });
}));

router.get('/:id/rubric', requireAuth, ah(async (req, res) => {
  const [[rubric]] = await pool.query('SELECT * FROM rubrics WHERE assignment_id = ?', [req.params.id]);
  if (!rubric) return res.json({ success: true, rubric: null, criteria: [] });
  const [criteria] = await pool.query('SELECT * FROM rubric_criteria WHERE rubric_id = ? ORDER BY sort_order', [rubric.id]);
  res.json({ success: true, rubric, criteria });
}));

router.post('/submissions/:submissionId/rubric-score', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { scores } = req.body; // [{criteriaId, score, comment}]
  for (const s of scores || []) {
    await pool.query(
      `INSERT INTO submission_rubric_scores (submission_id, criteria_id, score, comment) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE score = VALUES(score), comment = VALUES(comment)`,
      [req.params.submissionId, s.criteriaId, s.score, s.comment || null]
    );
  }
  const totalScore = (scores || []).reduce((sum, s) => sum + Number(s.score || 0), 0);
  await pool.query('UPDATE assignment_submissions SET score = ?, graded_by = ?, graded_at = NOW() WHERE id = ?', [totalScore, req.user.id, req.params.submissionId]);
  res.json({ success: true, totalScore });
}));

export default router;
