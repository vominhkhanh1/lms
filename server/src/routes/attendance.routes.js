import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Tính khoảng cách 2 điểm GPS theo công thức Haversine (mét) — dùng thật cho #100
function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// #98,99,100,101 GV mở phiên điểm danh (manual/qr/gps/faceid)
router.post('/sessions', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { classSectionId, method, gpsLat, gpsLng, gpsRadiusM } = req.body;
  if (!classSectionId) throw new ApiError(400, 'Thiếu lớp học phần');

  const qrToken = method === 'qr' ? crypto.randomBytes(12).toString('hex') : null;
  const qrExpiresAt = method === 'qr' ? new Date(Date.now() + 15 * 60 * 1000) : null;

  const [result] = await pool.query(
    `INSERT INTO attendance_sessions (class_section_id, session_date, method, qr_token, qr_expires_at, gps_lat, gps_lng, gps_radius_m, created_by)
     VALUES (?, CURDATE(), ?, ?, ?, ?, ?, ?, ?)`,
    [classSectionId, method || 'manual', qrToken, qrExpiresAt, gpsLat || null, gpsLng || null, gpsRadiusM || 100, req.user.id]
  );
  res.status(201).json({ success: true, id: result.insertId, qrToken });
}));

// SV check-in vào phiên (qr/gps/faceid đều đi qua đây — faceid: xem TRACKING_168.md,
// hiện chỉ ghi nhận method='faceid' khi SV tự bấm, CHƯA xác minh khuôn mặt thật)
router.post('/sessions/:id/check-in', requireAuth, requireRole('student'), ah(async (req, res) => {
  const { qrToken, studentLat, studentLng } = req.body;
  const [[session]] = await pool.query('SELECT * FROM attendance_sessions WHERE id = ?', [req.params.id]);
  if (!session) throw new ApiError(404, 'Phiên điểm danh không tồn tại');

  if (session.method === 'qr') {
    if (!qrToken || qrToken !== session.qr_token) return res.json({ success: false, message: 'Mã QR không đúng' });
    if (new Date(session.qr_expires_at) < new Date()) return res.json({ success: false, message: 'Mã QR đã hết hạn' });
  }

  let distance = null;
  if (session.method === 'gps') {
    if (studentLat == null || studentLng == null) return res.json({ success: false, message: 'Thiếu vị trí GPS' });
    distance = Math.round(distanceMeters(session.gps_lat, session.gps_lng, studentLat, studentLng));
    if (distance > session.gps_radius_m) {
      return res.json({ success: false, message: `Bạn đang ở quá xa lớp học (${distance}m, cho phép ${session.gps_radius_m}m)` });
    }
  }

  await pool.query(
    `INSERT INTO attendance_records (session_id, student_id, status, checked_in_at, student_lat, student_lng, distance_m)
     VALUES (?, ?, 'present', NOW(), ?, ?, ?)
     ON DUPLICATE KEY UPDATE status='present', checked_in_at=NOW(), student_lat=VALUES(student_lat), student_lng=VALUES(student_lng), distance_m=VALUES(distance_m)`,
    [req.params.id, req.user.id, studentLat || null, studentLng || null, distance]
  );
  res.json({ success: true, message: 'Điểm danh thành công' });
}));

// GV điểm danh thủ công cho 1 SV (vắng/trễ/có phép)
router.post('/sessions/:id/mark', requireAuth, requireRole('lecturer'), ah(async (req, res) => {
  const { studentId, status, note } = req.body;
  await pool.query(
    `INSERT INTO attendance_records (session_id, student_id, status, checked_in_at, note) VALUES (?, ?, ?, NOW(), ?)
     ON DUPLICATE KEY UPDATE status=VALUES(status), note=VALUES(note)`,
    [req.params.id, studentId, status || 'present', note || null]
  );
  res.json({ success: true });
}));

router.get('/sessions/:id', requireAuth, ah(async (req, res) => {
  const [[session]] = await pool.query('SELECT * FROM attendance_sessions WHERE id = ?', [req.params.id]);
  const [records] = await pool.query(
    `SELECT ar.*, u.full_name, sp.student_code FROM attendance_records ar
     JOIN users u ON u.id = ar.student_id LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE ar.session_id = ?`,
    [req.params.id]
  );
  res.json({ success: true, session, records });
}));

// #108 Báo cáo chuyên cần theo lớp học phần
router.get('/class/:classSectionId/report', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id AS student_id, u.full_name, sp.student_code,
            COUNT(ar.id) AS total_sessions,
            SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END) AS present_count,
            SUM(CASE WHEN ar.status = 'absent' THEN 1 ELSE 0 END) AS absent_count,
            SUM(CASE WHEN ar.status = 'late' THEN 1 ELSE 0 END) AS late_count
     FROM enrollments e
     JOIN users u ON u.id = e.student_id
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     LEFT JOIN attendance_sessions ases ON ases.class_section_id = e.class_section_id
     LEFT JOIN attendance_records ar ON ar.session_id = ases.id AND ar.student_id = u.id
     WHERE e.class_section_id = ? AND e.status = 'enrolled'
     GROUP BY u.id, u.full_name, sp.student_code`,
    [req.params.classSectionId]
  );
  res.json({ success: true, report: rows });
}));

export default router;
