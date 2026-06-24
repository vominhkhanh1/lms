import { pool } from '../config/db.js';

// Tạo thông báo cho NHIỀU user cùng lúc (giống addNotification ở bản cũ)
export async function notifyUsers(userIds, message, type = 'info', connOrPool = pool) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (!ids.length) return;
  const values = ids.map((uid) => [uid, message, type]);
  await connOrPool.query('INSERT INTO notifications (user_id, message, type) VALUES ?', [values]);
}
