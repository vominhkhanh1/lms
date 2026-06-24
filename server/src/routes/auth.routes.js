import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLog.js';

const router = Router();

function publicUser(row) {
  if (!row) return null;
  const { password_hash, ...rest } = row;
  return rest;
}

const USER_WITH_PROFILE_SQL = `
  SELECT u.*, sp.student_code, c.name AS cohort_name FROM users u
  LEFT JOIN student_profiles sp ON sp.user_id = u.id
  LEFT JOIN student_cohorts c ON c.id = sp.cohort_id
  WHERE u.id = ?
`;

// #2 Đăng nhập
router.post('/login', ah(async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) throw new ApiError(400, 'Vui lòng nhập tài khoản và mật khẩu');

  const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
  const user = rows[0];
  if (!user) return res.json({ success: false, message: 'Tài khoản không tồn tại' });

  if (user.status === 'locked') {
    return res.json({ success: false, message: 'Tài khoản đã bị khoá. Liên hệ quản trị viên.' });
  }
  if (user.status === 'inactive') {
    return res.json({ success: false, message: 'Tài khoản không còn hoạt động' });
  }

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.json({ success: false, message: 'Sai mật khẩu' });

  await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
  const token = signToken(user);
  await logActivity({ user: { id: user.id } }, { action: 'login', entityType: 'user', entityId: user.id, description: `${user.full_name} đăng nhập` });

  const [fullRows] = await pool.query(USER_WITH_PROFILE_SQL, [user.id]);
  res.json({ success: true, token, user: publicUser(fullRows[0]) });
}));

// #3 Đăng xuất — JWT là stateless nên chỉ cần client xoá token; ta vẫn ghi log
router.post('/logout', requireAuth, ah(async (req, res) => {
  await logActivity(req, { action: 'logout', entityType: 'user', entityId: req.user.id });
  res.json({ success: true });
}));

// Lấy thông tin user hiện tại (dùng khi reload trang, đã có token)
router.get('/me', requireAuth, ah(async (req, res) => {
  const [rows] = await pool.query(USER_WITH_PROFILE_SQL, [req.user.id]);
  if (!rows[0]) throw new ApiError(404, 'Người dùng không tồn tại');
  res.json({ success: true, user: publicUser(rows[0]) });
}));

// #5 Đổi mật khẩu
router.post('/change-password', requireAuth, ah(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (!oldPassword || !newPassword) throw new ApiError(400, 'Thiếu thông tin');
  if (newPassword.length < 6) throw new ApiError(400, 'Mật khẩu mới phải có ít nhất 6 ký tự');

  const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  const user = rows[0];
  const ok = await bcrypt.compare(oldPassword, user.password_hash);
  if (!ok) return res.json({ success: false, message: 'Mật khẩu cũ không đúng' });

  const hash = await bcrypt.hash(newPassword, 10);
  await pool.query('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [hash, user.id]);
  await logActivity(req, { action: 'change_password', entityType: 'user', entityId: user.id });
  res.json({ success: true, message: 'Đổi mật khẩu thành công' });
}));

// #4 Quên mật khẩu — bước 1: tạo token đặt lại
// LƯU Ý THẬT: nếu chưa cấu hình SMTP thật ở system_settings, token được trả
// thẳng trong response (chế độ DEV) để bạn tự test luồng — KHÔNG gửi email
// thật. Muốn gửi email thật: cài thêm `nodemailer`, cấu hình SMTP, rồi gọi nó
// ở chỗ TODO bên dưới.
router.post('/forgot-password', ah(async (req, res) => {
  const { username } = req.body;
  const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
  const user = rows[0];
  // Luôn trả message giống nhau dù tài khoản có tồn tại hay không, tránh dò username
  const genericMsg = 'Nếu tài khoản tồn tại, hướng dẫn đặt lại mật khẩu đã được tạo';
  if (!user) return res.json({ success: true, message: genericMsg });

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 phút
  await pool.query(
    'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
    [user.id, tokenHash, expiresAt]
  );

  // TODO: gửi rawToken qua email thật ở đây nếu đã cấu hình SMTP
  await logActivity({ user: { id: user.id } }, { action: 'forgot_password', entityType: 'user', entityId: user.id });

  res.json({ success: true, message: genericMsg, devToken: rawToken, devNote: 'Chế độ DEV: trả token thẳng vì chưa cấu hình SMTP thật' });
}));

// #4 Quên mật khẩu — bước 2: đặt lại bằng token
router.post('/reset-password', ah(async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) throw new ApiError(400, 'Thiếu thông tin');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const [rows] = await pool.query(
    `SELECT * FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
     ORDER BY id DESC LIMIT 1`,
    [tokenHash]
  );
  const resetRow = rows[0];
  if (!resetRow) return res.json({ success: false, message: 'Token không hợp lệ hoặc đã hết hạn' });

  const hash = await bcrypt.hash(newPassword, 10);
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, resetRow.user_id]);
  await pool.query('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [resetRow.id]);
  res.json({ success: true, message: 'Đặt lại mật khẩu thành công, mời đăng nhập' });
}));

// #6 Xác thực OTP — bước 1: yêu cầu mã OTP
// LƯU Ý THẬT: gửi SMS thật cần dịch vụ trả phí (Twilio/eSMS/Speedsms...).
// Chưa cấu hình → mã trả thẳng trong response (chế độ DEV).
router.post('/otp/request', requireAuth, ah(async (req, res) => {
  const { purpose } = req.body;
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 phút
  await pool.query(
    'INSERT INTO otp_codes (user_id, code_hash, purpose, expires_at) VALUES (?, ?, ?, ?)',
    [req.user.id, codeHash, purpose || 'general', expiresAt]
  );
  res.json({ success: true, devCode: code, devNote: 'Chế độ DEV: trả mã thẳng vì chưa cấu hình SMS thật' });
}));

// #6 Xác thực OTP — bước 2: xác minh mã
router.post('/otp/verify', requireAuth, ah(async (req, res) => {
  const { code, purpose } = req.body;
  const codeHash = crypto.createHash('sha256').update(String(code)).digest('hex');
  const [rows] = await pool.query(
    `SELECT * FROM otp_codes WHERE user_id = ? AND purpose = ? AND verified_at IS NULL
     ORDER BY id DESC LIMIT 1`,
    [req.user.id, purpose || 'general']
  );
  const otp = rows[0];
  if (!otp) return res.json({ success: false, message: 'Không tìm thấy mã OTP, hãy yêu cầu mã mới' });
  if (new Date(otp.expires_at) < new Date()) return res.json({ success: false, message: 'Mã OTP đã hết hạn' });
  if (otp.attempts >= 5) return res.json({ success: false, message: 'Bạn đã nhập sai quá nhiều lần, hãy yêu cầu mã mới' });

  if (otp.code_hash !== codeHash) {
    await pool.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [otp.id]);
    return res.json({ success: false, message: 'Mã OTP không đúng' });
  }
  await pool.query('UPDATE otp_codes SET verified_at = NOW() WHERE id = ?', [otp.id]);
  res.json({ success: true, message: 'Xác thực OTP thành công' });
}));

// ── Public endpoint: danh sách tài khoản demo + stats (không cần đăng nhập)
// Dùng cho trang Login để hiển thị "Chọn nhanh" động từ DB
router.get('/demo-accounts', ah(async (req, res) => {
  const [users] = await pool.query(
    `SELECT u.id, u.username, u.full_name, u.role, u.department_label,
            sp.student_code
     FROM users u
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE u.status = 'active'
     ORDER BY u.role, u.id`
  );

  const [[roleCount]]    = await pool.query('SELECT COUNT(DISTINCT code) as n FROM roles');
  const [[userCount]]    = await pool.query("SELECT COUNT(*) as n FROM users WHERE status = 'active'");
  const [[subjectCount]] = await pool.query("SELECT COUNT(*) as n FROM subjects WHERE status = 'approved'");
  const [[classCount]]   = await pool.query("SELECT COUNT(*) as n FROM class_sections WHERE status IN ('open','ongoing')");

  res.json({
    success: true,
    users,
    stats: {
      roles:    roleCount.n,
      users:    userCount.n,
      subjects: subjectCount.n,
      classes:  classCount.n,
    },
  });
}));

export default router;

