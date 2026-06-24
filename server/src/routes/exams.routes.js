import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notifyUsers } from '../utils/notify.js';

const router = Router();

// ── #131,132 Ngân hàng câu hỏi ────────────────────────────────────────────
router.get('/question-bank', requireAuth, requireRole('lecturer', 'training', 'admin'), ah(async (req, res) => {
  const { subjectId, difficulty } = req.query;
  let sql = "SELECT * FROM question_bank WHERE status = 'active'";
  const params = [];
  if (subjectId) { sql += ' AND subject_id = ?'; params.push(subjectId); }
  if (difficulty) { sql += ' AND difficulty = ?'; params.push(difficulty); }
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, questions: rows.map((q) => ({ ...q, options_json: safeParse(q.options_json) })) });
}));

router.post('/question-bank', requireAuth, requireRole('lecturer', 'training', 'admin'), ah(async (req, res) => {
  const { subjectId, type, content, options, correctIndex, difficulty, tags } = req.body;
  if (!content) throw new ApiError(400, 'Thiếu nội dung câu hỏi');
  const [result] = await pool.query(
    `INSERT INTO question_bank (subject_id, type, content, options_json, correct_index, difficulty, tags, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [subjectId || null, type || 'mcq', content, options ? JSON.stringify(options) : null, correctIndex ?? null, difficulty || 'medium', tags || null, req.user.id]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

router.put('/question-bank/:id', requireAuth, requireRole('lecturer', 'training', 'admin'), ah(async (req, res) => {
  const { content, options, correctIndex, difficulty, tags } = req.body;
  await pool.query(
    `UPDATE question_bank SET content = COALESCE(?, content), options_json = COALESCE(?, options_json),
     correct_index = COALESCE(?, correct_index), difficulty = COALESCE(?, difficulty), tags = COALESCE(?, tags)
     WHERE id = ?`,
    [content, options ? JSON.stringify(options) : null, correctIndex, difficulty, tags, req.params.id]
  );
  res.json({ success: true });
}));

router.delete('/question-bank/:id', requireAuth, requireRole('lecturer', 'training', 'admin'), ah(async (req, res) => {
  await pool.query("UPDATE question_bank SET status = 'archived' WHERE id = ?", [req.params.id]);
  res.json({ success: true });
}));

function safeParse(json) {
  if (!json) return null;
  if (typeof json !== 'string') return json; // mysql2 có thể đã tự parse JSON column
  try { return JSON.parse(json); } catch { return null; }
}

// ── Đề thi/Quiz ─────────────────────────────────────────────────────────
// Danh sách TOÀN BỘ đề thi (lọc theo classSectionId ở client nếu cần)
router.get('/', requireAuth, ah(async (req, res) => {
  const { classSectionId } = req.query;
  let sql = 'SELECT * FROM exams WHERE 1=1';
  const params = [];
  if (classSectionId) { sql += ' AND class_section_id = ?'; params.push(classSectionId); }
  sql += ' ORDER BY id DESC';
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, exams: rows });
}));

// Toàn bộ câu hỏi của TẤT CẢ đề thi, dạng phẳng giống bản cũ (db.questions) —
// ẨN đáp án đúng với sinh viên, CHỈ giảng viên/đào tạo mới thấy "correct"
router.get('/questions/all', requireAuth, ah(async (req, res) => {
  const canSeeAnswer = ['lecturer', 'training', 'admin', 'depthead'].includes(req.user.role);
  const [rows] = await pool.query(
    `SELECT qb.id, eq.exam_id AS examId, qb.content, qb.options_json, qb.correct_index
     FROM exam_questions eq JOIN question_bank qb ON qb.id = eq.question_id ORDER BY eq.exam_id, eq.sort_order`
  );
  const mapped = rows.map((q) => ({
    id: q.id,
    examId: q.examId,
    content: q.content,
    options: safeParse(q.options_json) || [],
    ...(canSeeAnswer ? { correct: q.correct_index } : {}),
  }));
  res.json({ success: true, questions: mapped });
}));

router.get('/class/:classSectionId', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM exams WHERE class_section_id = ? ORDER BY id DESC', [req.params.classSectionId]);
  res.json({ success: true, exams: rows });
}));

router.get('/:id', requireAuth, ah(async (req, res) => {
  const [[exam]] = await pool.query('SELECT * FROM exams WHERE id = ?', [req.params.id]);
  if (!exam) throw new ApiError(404, 'Không tìm thấy đề thi');
  const [questions] = await pool.query(
    `SELECT qb.id, qb.type, qb.content, qb.options_json, eq.sort_order,
            ${req.query.includeAnswer === '1' ? 'qb.correct_index,' : ''} qb.difficulty
     FROM exam_questions eq JOIN question_bank qb ON qb.id = eq.question_id
     WHERE eq.exam_id = ? ORDER BY eq.sort_order`,
    [req.params.id]
  );
  res.json({ success: true, exam, questions: questions.map((q) => ({ ...q, options_json: safeParse(q.options_json) })) });
}));

// #135,138,140 Tạo đề thi (Quiz/giữa kỳ/cuối kỳ/hỗn hợp)
router.post('/', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  const { classSectionId, title, examType, duration, startTime, endTime, shuffleQuestions, lockBrowser, passingScore, maxAttempts, questionIds } = req.body;
  if (!classSectionId || !title || !startTime || !endTime) throw new ApiError(400, 'Thiếu thông tin đề thi');

  const [result] = await pool.query(
    `INSERT INTO exams (class_section_id, title, exam_type, duration, start_time, end_time,
     shuffle_questions, lock_browser, passing_score, max_attempts, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [classSectionId, title, examType || 'quiz', duration || 30, startTime, endTime,
     shuffleQuestions ? 1 : 0, lockBrowser ? 1 : 0, passingScore || 5, maxAttempts || 1, req.user.id]
  );
  const examId = result.insertId;
  for (let i = 0; i < (questionIds || []).length; i++) {
    await pool.query('INSERT INTO exam_questions (exam_id, question_id, sort_order) VALUES (?, ?, ?)', [examId, questionIds[i], i + 1]);
  }

  const [enrolled] = await pool.query("SELECT student_id FROM enrollments WHERE class_section_id = ? AND status = 'enrolled'", [classSectionId]);
  await notifyUsers(enrolled.map((e) => e.student_id), `📝 Bài kiểm tra mới: "${title}"`, 'new_exam');

  res.status(201).json({ success: true, id: examId });
}));

// #134 Sinh đề tự động — chọn ngẫu nhiên N câu từ ngân hàng theo subject/độ khó
// Tương đương addQuestion(examId, data) bản cũ: tạo câu hỏi MỚI và gắn luôn
// vào đề thi này trong 1 lần gọi (thay vì phải gọi 2 API: tạo bank + link)
router.post('/:id/add-question', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  const { content, options, correct, difficulty } = req.body;
  const [qResult] = await pool.query(
    `INSERT INTO question_bank (type, content, options_json, correct_index, difficulty, created_by)
     VALUES ('mcq', ?, ?, ?, ?, ?)`,
    [content, JSON.stringify(options || []), correct ?? null, difficulty || 'medium', req.user.id]
  );
  const [[{ maxOrder }]] = await pool.query('SELECT COALESCE(MAX(sort_order),0) AS maxOrder FROM exam_questions WHERE exam_id = ?', [req.params.id]);
  await pool.query('INSERT INTO exam_questions (exam_id, question_id, sort_order) VALUES (?, ?, ?)', [req.params.id, qResult.insertId, maxOrder + 1]);
  res.status(201).json({ success: true, id: qResult.insertId });
}));

router.post('/auto-generate', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  const { subjectId, count, difficulty } = req.body;
  let sql = "SELECT id FROM question_bank WHERE status = 'active'";
  const params = [];
  if (subjectId) { sql += ' AND subject_id = ?'; params.push(subjectId); }
  if (difficulty) { sql += ' AND difficulty = ?'; params.push(difficulty); }
  sql += ' ORDER BY RAND() LIMIT ?';
  params.push(Number(count) || 10);
  const [rows] = await pool.query(sql, params);
  res.json({ success: true, questionIds: rows.map((r) => r.id) });
}));

// Bắt đầu làm bài (tạo attempt) — #144 không cho thi nếu đã hết maxAttempts
router.post('/:id/start', requireAuth, requireRole('student'), ah(async (req, res) => {
  const [[exam]] = await pool.query('SELECT * FROM exams WHERE id = ?', [req.params.id]);
  if (!exam) throw new ApiError(404, 'Đề thi không tồn tại');
  const [[{ cnt }]] = await pool.query('SELECT COUNT(*) AS cnt FROM exam_attempts WHERE exam_id = ? AND student_id = ?', [req.params.id, req.user.id]);
  if (cnt >= exam.max_attempts) return res.json({ success: false, message: 'Bạn đã hết số lần làm bài cho phép' });
  await pool.query('INSERT INTO exam_attempts (exam_id, student_id) VALUES (?, ?)', [req.params.id, req.user.id]);
  res.json({ success: true });
}));

router.get('/:id/has-attempted/:studentId', requireAuth, ah(async (req, res) => {
  const [[{ cnt }]] = await pool.query('SELECT COUNT(*) AS cnt FROM exam_results WHERE exam_id = ? AND student_id = ?', [req.params.id, req.params.studentId]);
  res.json({ success: true, hasAttempted: cnt > 0 });
}));

// #136,137,142 Nộp bài — tự chấm MCQ, tự luận chờ chấm tay
router.post('/:id/submit', requireAuth, requireRole('student'), ah(async (req, res) => {
  const examId = req.params.id;
  const studentId = req.user.id;
  const { answers, essayAnswer, timeSpent } = req.body; // answers: index[] theo đúng thứ tự sort_order

  const [[exam]] = await pool.query('SELECT * FROM exams WHERE id = ?', [examId]);
  if (!exam) throw new ApiError(404, 'Đề thi không tồn tại');
  const [questions] = await pool.query(
    `SELECT qb.id, qb.type, qb.correct_index FROM exam_questions eq
     JOIN question_bank qb ON qb.id = eq.question_id WHERE eq.exam_id = ? ORDER BY eq.sort_order`,
    [examId]
  );
  if (!questions.length) throw new ApiError(400, 'Đề thi chưa có câu hỏi');

  const mcqQuestions = questions.filter((q) => q.type === 'mcq');
  let correctCount = 0;
  mcqQuestions.forEach((q, i) => {
    if (Number(answers?.[i]) === Number(q.correct_index)) correctCount++;
  });

  const hasEssay = questions.some((q) => q.type === 'essay');
  const score = mcqQuestions.length ? Math.round((correctCount / mcqQuestions.length) * 10 * 10) / 10 : null;
  const status = hasEssay ? 'pending_grading' : (score >= exam.passing_score ? 'pass' : 'fail');

  await pool.query(
    `INSERT INTO exam_results (student_id, exam_id, class_section_id, answers_json, essay_answer, score, max_score,
     correct_count, total_questions, status, time_spent)
     VALUES (?, ?, ?, ?, ?, ?, 10, ?, ?, ?, ?)`,
    [studentId, examId, exam.class_section_id, JSON.stringify(answers || []), essayAnswer || null,
     score, correctCount, questions.length, status, timeSpent || null]
  );

  const [[student]] = await pool.query('SELECT full_name FROM users WHERE id = ?', [studentId]);
  const [[cls]] = await pool.query('SELECT lecturer_id, dept_head_id FROM class_sections WHERE id = ?', [exam.class_section_id]);
  const targets = [cls?.lecturer_id, cls?.dept_head_id].filter(Boolean);
  await notifyUsers(targets, `📊 ${student.full_name} nộp bài "${exam.title}"${score != null ? ` - Điểm: ${score}/10` : ' - chờ chấm tự luận'}`, 'exam_submitted');

  res.json({ success: true, score, correctCount, totalQuestions: questions.length, status });
}));

// #143 Chấm thủ công (tự luận)
router.post('/results/:resultId/grade', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { score } = req.body;
  const [[result]] = await pool.query('SELECT * FROM exam_results WHERE id = ?', [req.params.resultId]);
  if (!result) throw new ApiError(404, 'Không tìm thấy bài thi');
  const [[exam]] = await pool.query('SELECT passing_score FROM exams WHERE id = ?', [result.exam_id]);
  const status = score >= exam.passing_score ? 'pass' : 'fail';
  await pool.query('UPDATE exam_results SET score = ?, status = ?, graded_by = ?, graded_at = NOW() WHERE id = ?', [score, status, req.user.id, req.params.resultId]);
  res.json({ success: true });
}));

// Toàn bộ kết quả thi (dùng cho dashboard thống kê — admin/đào tạo/trưởng BM)
router.get('/results/all', requireAuth, requireRole('admin', 'training', 'depthead', 'principal', 'lecturer', 'hr'), ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM exam_results ORDER BY id DESC LIMIT 2000');
  res.json({ success: true, results: rows });
}));

router.get('/:id/results', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT er.*, u.full_name, sp.student_code FROM exam_results er
     JOIN users u ON u.id = er.student_id LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE er.exam_id = ? ORDER BY er.submitted_at DESC`,
    [req.params.id]
  );
  res.json({ success: true, results: rows });
}));

router.get('/results/mine/:studentId', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT er.*, e.title, e.is_published_result FROM exam_results er
     JOIN exams e ON e.id = er.exam_id WHERE er.student_id = ? ORDER BY er.id DESC`,
    [req.params.studentId]
  );
  res.json({ success: true, results: rows });
}));

// #144 Công bố kết quả
router.post('/:id/publish-results', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  await pool.query('UPDATE exams SET is_published_result = 1 WHERE id = ?', [req.params.id]);
  res.json({ success: true });
}));

// #139 Chống gian lận — ghi log sự kiện thật (rời tab/thoát fullscreen...) từ trình duyệt
router.post('/:id/anti-cheat-log', requireAuth, requireRole('student'), ah(async (req, res) => {
  const { eventType } = req.body;
  await pool.query('INSERT INTO anti_cheat_logs (exam_id, student_id, event_type) VALUES (?, ?, ?)', [req.params.id, req.user.id, eventType]);
  res.json({ success: true });
}));

router.get('/:id/anti-cheat-log/:studentId', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM anti_cheat_logs WHERE exam_id = ? AND student_id = ? ORDER BY occurred_at', [req.params.id, req.params.studentId]);
  res.json({ success: true, logs: rows });
}));

// #145 Phúc khảo
router.post('/results/:resultId/regrade-request', requireAuth, requireRole('student'), ah(async (req, res) => {
  const { reason } = req.body;
  if (!reason) throw new ApiError(400, 'Vui lòng nêu lý do phúc khảo');
  const [result] = await pool.query(
    'INSERT INTO regrade_requests (exam_result_id, student_id, reason) VALUES (?, ?, ?)',
    [req.params.resultId, req.user.id, reason]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

router.post('/regrade-requests/:id/resolve', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  const { approve, newScore } = req.body;
  await pool.query(
    'UPDATE regrade_requests SET status = ?, new_score = ?, resolved_by = ?, resolved_at = NOW() WHERE id = ?',
    [approve ? 'approved' : 'rejected', approve ? newScore : null, req.user.id, req.params.id]
  );
  if (approve && newScore != null) {
    const [[rr]] = await pool.query('SELECT exam_result_id FROM regrade_requests WHERE id = ?', [req.params.id]);
    await pool.query('UPDATE exam_results SET score = ? WHERE id = ?', [newScore, rr.exam_result_id]);
  }
  res.json({ success: true });
}));

export default router;
