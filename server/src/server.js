import dotenv from 'dotenv';
dotenv.config();
import app from './app.js';
import { assertDbConnection } from './config/db.js';

const PORT = process.env.PORT || 4000;

async function main() {
  try {
    await assertDbConnection();
    console.log('✅ Kết nối MySQL thành công');
  } catch (err) {
    console.error('❌ KHÔNG kết nối được MySQL:', err.message);
    console.error('   → Kiểm tra: XAMPP/Laragon đã bật MySQL chưa? File server/.env đã đúng DB_HOST/DB_USER/DB_PASSWORD/DB_NAME chưa?');
    console.error('   → Đã chạy file database/schema.sql trong phpMyAdmin chưa?');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`🚀 UniLMS API đang chạy tại http://localhost:${PORT}`);
  });
}

main();
