// Bọc handler async để lỗi tự nhảy vào next(err) → errorHandler xử lý,
// không cần viết try/catch lặp lại ở từng route.
export const ah = (fn) => (req, res, next) => fn(req, res, next).catch(next);
