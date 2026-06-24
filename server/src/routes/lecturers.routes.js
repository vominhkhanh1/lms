import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { makeUploader } from '../middleware/upload.js';

const router = Router();
const upload = makeUploader('certificates');

router.get('/:id/full-profile', requireAuth, ah(async (req, res) => {
  const id = req.params.id;
  const [[user]] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.avatar_base64, lp.* FROM users u
     LEFT JOIN lecturer_profiles lp ON lp.user_id = u.id WHERE u.id = ?`, [id]
  );
  const [degrees] = await pool.query('SELECT * FROM lecturer_degrees WHERE lecturer_id = ?', [id]);
  const [certs] = await pool.query('SELECT * FROM lecturer_certificates WHERE lecturer_id = ?', [id]);
  const [contracts] = await pool.query('SELECT * FROM lecturer_contracts WHERE lecturer_id = ?', [id]);
  const [history] = await pool.query('SELECT * FROM lecturer_work_history WHERE lecturer_id = ?', [id]);
  const [evaluations] = await pool.query('SELECT * FROM lecturer_evaluations WHERE lecturer_id = ?', [id]);
  const [rewards] = await pool.query('SELECT * FROM lecturer_rewards_discipline WHERE lecturer_id = ?', [id]);
  res.json({ success: true, profile: user, degrees, certificates: certs, contracts, workHistory: history, evaluations, rewardsDiscipline: rewards });
}));

// #45 Bằng cấp
router.post('/:id/degrees', requireAuth, requireRole('hr', 'admin'), upload.single('file'), ah(async (req, res) => {
  const { degreeName, major, school, graduatedYear } = req.body;
  const [result] = await pool.query(
    'INSERT INTO lecturer_degrees (lecturer_id, degree_name, major, school, graduated_year, file_path) VALUES (?, ?, ?, ?, ?, ?)',
    [req.params.id, degreeName, major || null, school || null, graduatedYear || null, req.file?.path || null]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

// #46 Chứng chỉ
router.post('/:id/certificates', requireAuth, requireRole('hr', 'admin'), upload.single('file'), ah(async (req, res) => {
  const { certName, issuedBy, issuedDate, expiresDate } = req.body;
  const [result] = await pool.query(
    'INSERT INTO lecturer_certificates (lecturer_id, cert_name, issued_by, issued_date, expires_date, file_path) VALUES (?, ?, ?, ?, ?, ?)',
    [req.params.id, certName, issuedBy || null, issuedDate || null, expiresDate || null, req.file?.path || null]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

// #47 Hợp đồng lao động
router.post('/:id/contracts', requireAuth, requireRole('hr', 'admin'), upload.single('file'), ah(async (req, res) => {
  const { contractNo, contractType, startDate, endDate, salary } = req.body;
  const [result] = await pool.query(
    'INSERT INTO lecturer_contracts (lecturer_id, contract_no, contract_type, start_date, end_date, salary, file_path) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [req.params.id, contractNo, contractType || 'official', startDate, endDate || null, salary || null, req.file?.path || null]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

// #48 Lịch sử công tác
router.post('/:id/work-history', requireAuth, requireRole('hr', 'admin'), ah(async (req, res) => {
  const { organization, position, startDate, endDate, note } = req.body;
  const [result] = await pool.query(
    'INSERT INTO lecturer_work_history (lecturer_id, organization, position, start_date, end_date, note) VALUES (?, ?, ?, ?, ?, ?)',
    [req.params.id, organization, position || null, startDate || null, endDate || null, note || null]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

// #49 Chấm công (chung cho mọi user, không riêng giảng viên)
router.post('/attendance/check-in', requireAuth, ah(async (req, res) => {
  await pool.query(
    `INSERT INTO staff_attendance (user_id, work_date, check_in, status) VALUES (?, CURDATE(), CURTIME(), 'present')
     ON DUPLICATE KEY UPDATE check_in = VALUES(check_in)`,
    [req.user.id]
  );
  res.json({ success: true });
}));

router.post('/attendance/check-out', requireAuth, ah(async (req, res) => {
  await pool.query('UPDATE staff_attendance SET check_out = CURTIME() WHERE user_id = ? AND work_date = CURDATE()', [req.user.id]);
  res.json({ success: true });
}));

router.get('/attendance/:userId', requireAuth, requireRole('hr', 'admin'), ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM staff_attendance WHERE user_id = ? ORDER BY work_date DESC LIMIT 60', [req.params.userId]);
  res.json({ success: true, attendance: rows });
}));

// #50 Đánh giá giảng viên
router.post('/:id/evaluations', requireAuth, requireRole('depthead', 'hr', 'admin'), ah(async (req, res) => {
  const { semester, score, comment } = req.body;
  const [result] = await pool.query(
    'INSERT INTO lecturer_evaluations (lecturer_id, semester, score, comment, evaluated_by) VALUES (?, ?, ?, ?, ?)',
    [req.params.id, semester, score || null, comment || null, req.user.id]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

// #52,53 Theo dõi & thống kê giờ dạy
router.post('/:id/teaching-hours', requireAuth, requireRole('lecturer', 'training', 'depthead'), ah(async (req, res) => {
  const { classSectionId, sessionDate, hours, note } = req.body;
  const [result] = await pool.query(
    'INSERT INTO teaching_hours_log (lecturer_id, class_section_id, session_date, hours, note) VALUES (?, ?, ?, ?, ?)',
    [req.params.id, classSectionId, sessionDate || new Date().toISOString().slice(0, 10), hours || 2, note || null]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

router.get('/:id/teaching-hours', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT thl.*, cs.name AS class_name FROM teaching_hours_log thl
     JOIN class_sections cs ON cs.id = thl.class_section_id WHERE thl.lecturer_id = ? ORDER BY thl.session_date DESC`,
    [req.params.id]
  );
  const totalHours = rows.reduce((sum, r) => sum + Number(r.hours), 0);
  res.json({ success: true, logs: rows, totalHours });
}));

// #54,55 Khen thưởng / Kỷ luật
router.post('/:id/rewards-discipline', requireAuth, requireRole('hr', 'admin'), ah(async (req, res) => {
  const { kind, title, description, decidedAt } = req.body;
  const [result] = await pool.query(
    'INSERT INTO lecturer_rewards_discipline (lecturer_id, kind, title, description, decided_at, decided_by) VALUES (?, ?, ?, ?, ?, ?)',
    [req.params.id, kind, title, description || null, decidedAt || null, req.user.id]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

export default router;
