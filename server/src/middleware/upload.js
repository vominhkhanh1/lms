import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

const baseDir = process.env.UPLOAD_DIR || 'uploads';

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// Tạo 1 middleware multer riêng cho từng "thư mục con" (materials/assignments/...)
// subfolder: 'materials' | 'assignments' | 'avatars' | 'certificates' | 'invoices'
export function makeUploader(subfolder) {
  const dir = path.join(baseDir, subfolder);
  ensureDir(dir);
  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, dir),
    filename: (req, file, cb) => {
      const safeExt = path.extname(file.originalname).slice(0, 10);
      const unique = crypto.randomBytes(8).toString('hex');
      cb(null, `${Date.now()}_${unique}${safeExt}`);
    },
  });
  return multer({
    storage,
    limits: { fileSize: 100 * 1024 * 1024 }, // 100MB — chỉnh nếu cần video lớn hơn
  });
}

// Đoán file_type cho bảng materials (#111-115) từ phần mở rộng file
export function detectMaterialType(originalName) {
  const ext = path.extname(originalName).toLowerCase();
  if (ext === '.pdf') return 'pdf';
  if (['.mp4', '.mov', '.mkv', '.avi', '.webm'].includes(ext)) return 'video';
  if (['.ppt', '.pptx'].includes(ext)) return 'slide';
  if (['.mp3', '.wav', '.m4a', '.ogg'].includes(ext)) return 'audio';
  if (['.epub', '.mobi', '.azw3'].includes(ext)) return 'ebook';
  return 'other';
}
