import { pool } from '../config/db.js';

// #12 Nhật ký hoạt động — gọi hàm này ở MỌI route làm thay đổi dữ liệu quan trọng
export async function logActivity(req, { action, entityType, entityId, description }) {
  try {
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, description, ip_address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.user?.id ?? null, action, entityType ?? null, entityId ?? null, description ?? null, req.ip ?? null]
    );
  } catch (err) {
    // Không để lỗi ghi log làm hỏng cả request chính
    console.error('[activityLog] ghi log thất bại:', err.message);
  }
}
