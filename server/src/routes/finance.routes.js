import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notifyUsers } from '../utils/notify.js';

const router = Router();

// #156 Đơn giá học phí theo tín chỉ
router.post('/tuition-rates', requireAuth, requireRole('accountant', 'admin'), ah(async (req, res) => {
  const { academicYearId, majorId, pricePerCredit } = req.body;
  if (!academicYearId || !pricePerCredit) throw new ApiError(400, 'Thiếu thông tin đơn giá học phí');
  const [result] = await pool.query(
    'INSERT INTO tuition_rates (academic_year_id, major_id, price_per_credit) VALUES (?, ?, ?)',
    [academicYearId, majorId || null, pricePerCredit]
  );
  res.status(201).json({ success: true, id: result.insertId });
}));

router.get('/tuition-rates', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM tuition_rates');
  res.json({ success: true, rates: rows });
}));

// #156 Tạo học phí học kỳ cho 1 SV (dựa trên số tín chỉ đã đăng ký trong kỳ)
router.post('/student-tuition/generate', requireAuth, requireRole('accountant', 'admin'), ah(async (req, res) => {
  const { studentId, semester, pricePerCredit, dueDate } = req.body;
  const [[{ totalCredits }]] = await pool.query(
    `SELECT COALESCE(SUM(s.credits), 0) AS totalCredits FROM enrollments e
     JOIN class_sections cs ON cs.id = e.class_section_id JOIN subjects s ON s.id = cs.subject_id
     WHERE e.student_id = ? AND cs.semester = ? AND e.status = 'enrolled'`,
    [studentId, semester]
  );
  const amountDue = totalCredits * pricePerCredit;
  const [result] = await pool.query(
    `INSERT INTO student_tuition (student_id, semester, total_credits, amount_due, due_date)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE total_credits = VALUES(total_credits), amount_due = VALUES(amount_due), due_date = VALUES(due_date)`,
    [studentId, semester, totalCredits, amountDue, dueDate || null]
  );
  res.status(201).json({ success: true, id: result.insertId, totalCredits, amountDue });
}));

// #158 Công nợ sinh viên
router.get('/student-tuition/:studentId', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM student_tuition WHERE student_id = ? ORDER BY id DESC', [req.params.studentId]);
  res.json({ success: true, tuition: rows });
}));

router.get('/student-tuition/:studentId/:semester/payments', requireAuth, ah(async (req, res) => {
  const [[st]] = await pool.query('SELECT id FROM student_tuition WHERE student_id = ? AND semester = ?', [req.params.studentId, req.params.semester]);
  if (!st) return res.json({ success: true, payments: [] });
  const [rows] = await pool.query('SELECT * FROM payments WHERE student_tuition_id = ? ORDER BY id DESC', [st.id]);
  res.json({ success: true, payments: rows });
}));

// #157 Thu học phí (kế toán ghi nhận tiền mặt/chuyển khoản)
router.post('/payments', requireAuth, requireRole('accountant', 'admin'), ah(async (req, res) => {
  const { studentTuitionId, amount, method, transactionRef } = req.body;
  if (!studentTuitionId || !amount) throw new ApiError(400, 'Thiếu thông tin thanh toán');
  await recordPayment({ studentTuitionId, amount, method: method || 'cash', transactionRef, isTestMode: 0, createdBy: req.user.id });
  res.status(201).json({ success: true });
}));

// #160 Thanh toán online — CHẾ ĐỘ TEST: không có cổng thanh toán thật phía sau.
// Muốn dùng thật: tích hợp SDK VNPay/Momo/Stripe ở đây, set isTestMode=0 sau khi xác minh.
router.post('/payments/online-test', requireAuth, requireRole('student'), ah(async (req, res) => {
  const { studentTuitionId, amount } = req.body;
  const ref = 'TEST' + Date.now();
  await recordPayment({ studentTuitionId, amount, method: 'online_test', transactionRef: ref, isTestMode: 1, createdBy: null });
  res.json({ success: true, message: 'Thanh toán THỬ thành công (chế độ test, không phải tiền thật)', transactionRef: ref });
}));

async function recordPayment({ studentTuitionId, amount, method, transactionRef, isTestMode, createdBy }) {
  const [result] = await pool.query(
    'INSERT INTO payments (student_tuition_id, amount, method, transaction_ref, is_test_mode, created_by) VALUES (?, ?, ?, ?, ?, ?)',
    [studentTuitionId, amount, method, transactionRef || null, isTestMode, createdBy]
  );
  const [[{ paid }]] = await pool.query("SELECT COALESCE(SUM(amount),0) AS paid FROM payments WHERE student_tuition_id = ? AND status = 'success'", [studentTuitionId]);
  const [[st]] = await pool.query('SELECT amount_due, student_id FROM student_tuition WHERE id = ?', [studentTuitionId]);
  const status = paid >= st.amount_due ? 'paid' : (paid > 0 ? 'partial' : 'unpaid');
  await pool.query('UPDATE student_tuition SET amount_paid = ?, status = ? WHERE id = ?', [paid, status, studentTuitionId]);

  // #159 Tạo hoá đơn PDF thật (không phải hoá đơn điện tử hợp lệ thuế vụ)
  const invoiceNo = 'INV' + Date.now();
  await pool.query('INSERT INTO invoices (payment_id, invoice_no) VALUES (?, ?)', [result.insertId, invoiceNo]);
  await notifyUsers([st.student_id], `💰 Thanh toán học phí ${amount.toLocaleString?.() || amount}đ thành công`, 'payment');
  return result.insertId;
}

// #161 Hoàn học phí
router.post('/refunds', requireAuth, requireRole('accountant', 'admin'), ah(async (req, res) => {
  const { studentTuitionId, amount, reason } = req.body;
  const [result] = await pool.query('INSERT INTO refunds (student_tuition_id, amount, reason) VALUES (?, ?, ?)', [studentTuitionId, amount, reason || null]);
  res.status(201).json({ success: true, id: result.insertId });
}));

router.post('/refunds/:id/approve', requireAuth, requireRole('accountant', 'admin'), ah(async (req, res) => {
  await pool.query("UPDATE refunds SET status = 'approved', approved_by = ?, processed_at = NOW() WHERE id = ?", [req.user.id, req.params.id]);
  res.json({ success: true });
}));

// #162 Báo cáo tài chính tổng hợp
router.get('/report', requireAuth, requireRole('accountant', 'admin', 'principal'), ah(async (req, res) => {
  const [[totals]] = await pool.query(
    `SELECT COALESCE(SUM(amount_due),0) AS totalDue, COALESCE(SUM(amount_paid),0) AS totalPaid FROM student_tuition`
  );
  const [[refundTotals]] = await pool.query("SELECT COALESCE(SUM(amount),0) AS totalRefunded FROM refunds WHERE status = 'approved'");
  const [bySemester] = await pool.query(
    `SELECT semester, SUM(amount_due) AS due, SUM(amount_paid) AS paid FROM student_tuition GROUP BY semester ORDER BY semester`
  );
  res.json({ success: true, totalDue: totals.totalDue, totalPaid: totals.totalPaid, totalRefunded: refundTotals.totalRefunded, bySemester });
}));

export default router;
