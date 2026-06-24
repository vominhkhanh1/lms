// Kết nối MySQL bằng connection pool (mysql2/promise).
// Pool tự quản lý nhiều connection, tái sử dụng — không cần tự mở/đóng tay.
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'unilms',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true, // trả DATE/DATETIME dạng string 'YYYY-MM-DD' thay vì JS Date (đỡ lệch timezone)
});

// Helper test kết nối — dùng lúc khởi động server để báo lỗi rõ ràng ngay,
// thay vì để lỗi "ECONNREFUSED" mơ hồ rơi xuống request đầu tiên của user.
export async function assertDbConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.query('SELECT 1');
  } finally {
    conn.release();
  }
}
