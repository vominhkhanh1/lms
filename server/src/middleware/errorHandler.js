// Middleware xử lý lỗi tập trung — đặt SAU CÙNG trong app.js.
// Bắt cả lỗi tự throw (ApiError) và lỗi MySQL (vd FK constraint, duplicate key).
export class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(err, req, res, next) {
  // Lỗi tự định nghĩa
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({ success: false, message: err.message });
  }

  // Lỗi MySQL phổ biến → dịch sang tiếng Việt dễ hiểu, không lộ chi tiết SQL
  if (err?.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ success: false, message: 'Dữ liệu đã tồn tại (trùng giá trị duy nhất)' });
  }
  if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.code === 'ER_ROW_IS_REFERENCED') {
    return res.status(409).json({ success: false, message: 'Không thể xoá vì dữ liệu này đang được dùng ở nơi khác' });
  }
  if (err?.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({ success: false, message: 'Dữ liệu liên kết không tồn tại (kiểm tra lại ID đã chọn)' });
  }
  if (err?.code === 'ECONNREFUSED') {
    return res.status(500).json({ success: false, message: 'Không kết nối được MySQL. Kiểm tra XAMPP đã khởi động MySQL chưa và file server/.env đã đúng chưa.' });
  }

  console.error('[UNHANDLED ERROR]', err);
  return res.status(500).json({ success: false, message: 'Lỗi hệ thống, vui lòng thử lại sau' });
}
