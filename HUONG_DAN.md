# 🎓 UniLMS Web – Hệ thống Quản lý Học tập Đại học

> **CẬP NHẬT LỚN:** Đã chuyển từ localStorage (giả lập) sang **MySQL thật**
> qua backend **Node.js + Express**. Xem mục "🐬 Cài đặt MySQL" bên dưới
> trước khi chạy `npm run dev`, nếu không trang sẽ không đăng nhập được.
>
> Xem **TRACKING_168.md** để biết chi tiết 168 chức năng: cái nào đã làm
> thật (có DB), cái nào còn là API-sẵn-sàng-chưa-có-giao diện, cái nào
> nằm ngoài khả năng làm thật (cần hạ tầng/dịch vụ bên ngoài).

---

## 🐬 BƯỚC 1 — Cài đặt MySQL (XAMPP / Laragon / WAMP đều dùng được)

1. Mở XAMPP Control Panel → Start **Apache** + **MySQL**
   (Apache chỉ cần để mở phpMyAdmin, KHÔNG dùng để chạy code PHP — code
   backend của dự án này viết bằng Node.js, không phải PHP).
2. Mở **phpMyAdmin** (`http://localhost/phpmyadmin`).
3. Vào tab **SQL**, dán toàn bộ nội dung file `database/schema.sql` → **Go**.
   → Database `unilms` được tạo với ~69 bảng (chưa có dữ liệu).
4. **KHÔNG** import dữ liệu mẫu bằng SQL — làm ở Bước 2 (an toàn hơn vì
   mật khẩu cần hash bằng bcrypt, không thể viết cứng trong file .sql).

## ⚙️ BƯỚC 2 — Cài đặt & chạy Backend (Node.js + Express)

```bash
cd unilms-web/server
npm install                      # cài express, mysql2, bcryptjs, jsonwebtoken...
cp .env.example .env              # rồi mở .env, sửa DB_PASSWORD nếu MySQL có mật khẩu
npm run seed                      # ⚠️ CHỈ CHẠY 1 LẦN — nạp dữ liệu mẫu (20 user, 7 môn học...)
npm run dev                       # chạy server tại http://localhost:4000
```

Thấy dòng `✅ Kết nối MySQL thành công` + `🚀 UniLMS API đang chạy tại
http://localhost:4000` là backend đã sẵn sàng. Nếu báo lỗi kết nối, xem
lại Bước 1 và file `server/.env`.

## 🚀 BƯỚC 3 — Chạy Frontend (React)

```bash
# Mở terminal MỚI (giữ terminal backend ở Bước 2 đang chạy)
cd unilms-web
cp .env.example .env              # mặc định trỏ về http://localhost:4000/api, không cần sửa
npm install                       # chạy 1 lần
npm run dev
```

Mở trình duyệt: **http://localhost:5173**

> Yêu cầu: **Node.js 18+** (kiểm tra: `node -v`). Phải chạy ĐỦ CẢ 2
> terminal (server + frontend) cùng lúc.

---

## 🔑 Tài khoản đăng nhập (mật khẩu: `123456` — đã hash bcrypt thật trong DB)

| Nhóm | Username | Tên | Chức năng |
|------|----------|-----|-----------|
| **Admin** | `admin` | Admin Hệ Thống | Quản lý tài khoản, thông báo, báo cáo |
| | `admin2` | Nguyễn Quản Trị | - |
| | `admin3` | Trần Hệ Thống | - |
| **HR** | `hr01` | Trần Thị Hương | Quản lý nhân sự |
| | `hr02` | Lê Minh Nhân | - |
| **Hiệu Trưởng** | `hieut` | PGS.TS Nguyễn Văn An | Phê duyệt môn học |
| | `hieupho` | TS. Trần Thị Bình | - |
| **Phòng ĐT** | `daotao` | Lê Thị Mai | Môn học, lớp học, đề xuất |
| **Trưởng BM** | `truongbm` | TS. Phạm Văn Bộ | Đề xuất, phân công GV |
| **Giảng Viên** | `giangvien` | ThS. Hoàng Thị Lan | Bài giảng, đề thi |
| | `giangvien2` | ThS. Trần Quốc Bảo | - |
| | `giangvien3` | TS. Nguyễn Minh Tuấn | - |
| | `giangvien4` | ThS. Võ Thị Hoa | - |
| **Sinh Viên** | `sinhvien` | Nguyễn Văn Sinh | Đăng ký, học, thi |
| | `sinhvien2`…`sinhvien7` | (xem server/src/seed.js) | - |
| **Kế Toán** *(mới)* | — | — | Vai trò mới cho module Tài chính, **chưa có** tài khoản mẫu — tự tạo qua "Quản lý tài khoản" |

---

## 📁 Cấu trúc thư mục (đã cập nhật)

```
unilms-web/
├── database/
│   └── schema.sql            ← MỚI: toàn bộ schema MySQL (~69 bảng)
├── server/                   ← MỚI: backend Node.js + Express
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── server.js / app.js
│       ├── config/db.js      ← MySQL connection pool (mysql2)
│       ├── middleware/       ← auth (JWT), upload (multer), errorHandler
│       ├── utils/            ← grading, similarity-check, notify, activityLog
│       ├── routes/           ← 1 file / nhóm chức năng (auth, users, exams,...)
│       └── seed.js           ← nạp dữ liệu mẫu (import từ src/data/database.js)
│
├── index.html
├── package.json
├── src/
│   ├── main.jsx
│   ├── App.jsx              ← Providers: AuthProvider BÊN NGOÀI DataProvider (đổi thứ tự)
│   ├── router.jsx           ← + màn hình "Đang tải..." khi đang kiểm tra token
│   ├── services/
│   │   └── api.js            ← MỚI: fetch wrapper gọi backend (JWT)
│   ├── data/
│   │   └── database.js      ← Chỉ còn giữ HẰNG SỐ (ROLES, ROLE_LABELS...) để hiển thị UI
│   │                           initialData CHỈ dùng làm nguồn seed (server/src/seed.js import trực tiếp)
│   ├── contexts/
│   │   ├── DataContext.jsx  ← ĐỔI: cache từ API thật, không còn localStorage
│   │   └── AuthContext.jsx  ← ĐỔI: JWT thật, không còn đọc db.users
│   ├── components/
│   └── pages/                ← Hầu hết KHÔNG đổi giao diện, chỉ thêm await ở các hành động
```

---

## ✨ Những gì THẬT sự thay đổi khi chuyển sang MySQL

| Trước (localStorage) | Sau (MySQL + Express) |
|---|---|
| Mật khẩu lưu **plaintext** trong mảng JS | Mật khẩu **hash bcrypt**, không bao giờ rời server |
| "Đăng nhập" = tìm trong mảng JS | JWT thật, hết hạn sau 7 ngày, ký bằng secret riêng |
| Chống vượt sĩ số = biến cờ trong React | **Transaction + row lock SQL thật** (`SELECT ... FOR UPDATE`) — an toàn với nhiều người dùng thật cùng lúc, không chỉ 1 tab |
| Dữ liệu mất khi xoá cache trình duyệt | Dữ liệu nằm trong MySQL, độc lập với trình duyệt |
| 1 người dùng = 1 bản dữ liệu riêng (mỗi máy) | **Nhiều người dùng thật cùng xem 1 dữ liệu** (đúng nghĩa hệ thống nhiều người dùng) |
| Không có nhật ký hoạt động thật | `activity_logs` ghi lại mọi hành động quan trọng |
| Không upload file thật | Upload file thật (multer) cho học liệu/bài tập/hồ sơ GV |

Xem **TRACKING_168.md** để biết đầy đủ 168 chức năng đã làm tới đâu.

## 🛠️ Lệnh khác

```bash
npm run build    # Build production (frontend)
npm run preview  # Xem bản build

cd server && npm run seed   # Reset dữ liệu mẫu (XOÁ dữ liệu hiện có trong các bảng demo rồi nạp lại)
```

## ⚠️ Khắc phục lỗi thường gặp

- **"Không thể kết nối tới server"** ở frontend → backend (Bước 2) chưa chạy, hoặc sai `VITE_API_URL` trong `.env`.
- **"ECONNREFUSED" / không kết nối MySQL** ở backend → XAMPP chưa bật MySQL, hoặc sai `DB_PASSWORD` trong `server/.env`.
- **Đăng nhập báo "Tài khoản không tồn tại"** → chưa chạy `npm run seed`, hoặc seed bị lỗi giữa đường (xem log terminal).
- **CORS error trên Console** → `CLIENT_ORIGIN` trong `server/.env` phải đúng `http://localhost:5173` (hoặc đúng port frontend đang chạy).
