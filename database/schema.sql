-- ============================================================================
--  UniLMS — MySQL SCHEMA
--  Hệ thống Quản lý Học tập Đại học
--
--  CÁCH DÙNG (phpMyAdmin):
--  1. Mở phpMyAdmin → tab "SQL" (hoặc "Import")
--  2. Dán/Chọn file này → Chạy (Go)
--  3. Database "unilms" sẽ được tạo với toàn bộ bảng (chưa có dữ liệu)
--  4. Có dữ liệu mẫu? Xem server/src/seed.js (chạy `npm run seed` sau khi
--     cấu hình server/.env) — KHÔNG seed bằng SQL vì mật khẩu cần hash bcrypt
--     do Node tạo ra, không thể viết cứng an toàn trong file .sql.
--
--  QUY ƯỚC:
--  - Mọi bảng: InnoDB + utf8mb4 (để lưu được tiếng Việt có dấu + emoji)
--  - Khóa chính: BIGINT UNSIGNED AUTO_INCREMENT (trừ bảng nối dùng khóa kép)
--  - Khóa ngoại được khai báo ở PHẦN CUỐI file (ALTER TABLE), không khai
--    báo ngay trong CREATE TABLE → tránh lỗi thứ tự bảng tham chiếu nhau
--  - "Xóa mềm" (status) cho: users, subjects, class_sections, lessons,
--    materials, question_bank — vì các bảng khác đang tham chiếu (FK)
--  - Mỗi PHẦN dưới đây tương ứng 1 nhóm trong danh sách "168 chức năng"
--    (ghi rõ số thứ tự chức năng trong comment để tiện đối chiếu)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS unilms
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE unilms;

SET NAMES utf8mb4;

-- ############################################################################
-- PHẦN I — HỆ THỐNG & QUẢN TRỊ  (chức năng #1–20)
-- ############################################################################

-- #7,8,9 Quản lý vai trò / quyền hạn / phân quyền chi tiết
CREATE TABLE roles (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(30)  NOT NULL UNIQUE,   -- 'admin','hr','principal',...
  name        VARCHAR(100) NOT NULL,          -- Tên hiển thị tiếng Việt
  description VARCHAR(255) NULL,
  is_system   TINYINT(1)   NOT NULL DEFAULT 0, -- 1 = vai trò gốc, không cho xoá
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE permissions (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(80)  NOT NULL UNIQUE,   -- 'student.create','grade.publish',...
  name        VARCHAR(150) NOT NULL,
  category    VARCHAR(60)  NOT NULL,          -- nhóm chức năng (vd 'Sinh viên')
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE role_permissions (
  role_id        BIGINT UNSIGNED NOT NULL,
  permission_id  BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #2,3,4,5,6,7,10,11 Đăng nhập/đăng xuất/quên-đổi mật khẩu/OTP/khoá-mở tài khoản
CREATE TABLE users (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username     VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,        -- bcrypt hash, KHÔNG lưu plaintext
  full_name    VARCHAR(150) NOT NULL,
  role         VARCHAR(30)  NOT NULL,         -- FK → roles.code
  email        VARCHAR(150) NULL,
  phone        VARCHAR(20)  NULL,
  avatar_base64 MEDIUMTEXT  NULL,             -- ảnh đại diện (giữ base64 như bản cũ)
  department_label VARCHAR(150) NULL,         -- nhãn phòng/khoa hiển thị nhanh (không phải FK)
  status       ENUM('active','inactive','locked') NOT NULL DEFAULT 'active',
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  last_login_at TIMESTAMP NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #4 Quên mật khẩu — token đặt lại mật khẩu (thật, nhưng gửi email/SMS thì cần
-- cấu hình SMTP/SMS thật ở system_settings; nếu chưa cấu hình thì token được
-- trả thẳng trong API response để demo/test, có ghi rõ trong response)
CREATE TABLE password_resets (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NOT NULL,
  token_hash  VARCHAR(255) NOT NULL,
  expires_at  TIMESTAMP NOT NULL,
  used_at     TIMESTAMP NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #6 Xác thực OTP (dùng cho đổi thông tin nhạy cảm / đăng nhập 2 lớp)
CREATE TABLE otp_codes (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NOT NULL,
  code_hash   VARCHAR(255) NOT NULL,
  purpose     VARCHAR(40)  NOT NULL,          -- 'login','reset_password','verify_phone'
  expires_at  TIMESTAMP NOT NULL,
  verified_at TIMESTAMP NULL,
  attempts    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #12 Nhật ký hoạt động — ghi lại MỌI hành động quan trọng
CREATE TABLE activity_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NULL,           -- NULL = hệ thống tự thực hiện
  action      VARCHAR(80)  NOT NULL,          -- 'login','create_user','approve_subject',...
  entity_type VARCHAR(60)  NULL,              -- 'user','subject','class_section',...
  entity_id   BIGINT UNSIGNED NULL,
  description VARCHAR(500) NULL,
  ip_address  VARCHAR(45)  NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_activity_user (user_id),
  INDEX idx_activity_entity (entity_type, entity_id),
  INDEX idx_activity_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #14,15,16,17,18 Cấu hình hệ thống (website/email/SMS/thông báo/menu) — key-value
CREATE TABLE system_settings (
  setting_key   VARCHAR(100) NOT NULL PRIMARY KEY,
  setting_value TEXT NULL,
  category      VARCHAR(40) NOT NULL DEFAULT 'general', -- 'site','email','sms','notification'
  updated_by    BIGINT UNSIGNED NULL,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #13 Quản lý menu hệ thống (menu động theo vai trò)
CREATE TABLE system_menus (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  label       VARCHAR(100) NOT NULL,
  path        VARCHAR(150) NOT NULL,
  icon        VARCHAR(60)  NULL,
  parent_id   BIGINT UNSIGNED NULL,
  sort_order  INT NOT NULL DEFAULT 0,
  visible_roles VARCHAR(255) NULL,            -- CSV role code, NULL = tất cả
  is_active   TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #19,20 Sao lưu / Khôi phục dữ liệu — log lại mỗi lần backup thật (export JSON)
CREATE TABLE backups (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  file_name   VARCHAR(255) NOT NULL,
  size_bytes  BIGINT UNSIGNED NULL,
  created_by  BIGINT UNSIGNED NULL,
  restored_at TIMESTAMP NULL,                 -- set khi bản backup này được dùng để khôi phục
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN II — CƠ CẤU ĐÀO TẠO & SINH VIÊN  (chức năng #21–40)
-- ############################################################################

-- #30,56 Quản lý khoa
CREATE TABLE departments (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(20)  NOT NULL UNIQUE,
  name        VARCHAR(150) NOT NULL,
  dean_id     BIGINT UNSIGNED NULL,           -- Trưởng khoa (FK → users.id)
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #57 Quản lý bộ môn
CREATE TABLE divisions (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  department_id BIGINT UNSIGNED NOT NULL,
  code          VARCHAR(20)  NOT NULL,
  name          VARCHAR(150) NOT NULL,
  head_id       BIGINT UNSIGNED NULL,         -- Trưởng bộ môn (FK → users.id)
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_division_code (department_id, code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #29 Quản lý ngành học
CREATE TABLE majors (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  department_id BIGINT UNSIGNED NOT NULL,
  code          VARCHAR(20)  NOT NULL UNIQUE,
  name          VARCHAR(150) NOT NULL,
  total_credits INT UNSIGNED NOT NULL DEFAULT 120,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #31 Quản lý niên khóa
CREATE TABLE academic_years (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(20) NOT NULL UNIQUE,    -- '2024-2025'
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  is_current  TINYINT(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #27 Quản lý lớp học (lớp sinh viên / lớp hành chính — khác lớp học phần)
CREATE TABLE student_cohorts (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code             VARCHAR(30)  NOT NULL UNIQUE,   -- 'CNTT2024A'
  name             VARCHAR(150) NOT NULL,
  major_id         BIGINT UNSIGNED NOT NULL,
  academic_year_id BIGINT UNSIGNED NOT NULL,
  advisor_id       BIGINT UNSIGNED NULL,           -- #40 Cố vấn học tập (FK → users.id)
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #26 Quản lý hồ sơ sinh viên (mở rộng users cho riêng role='student')
CREATE TABLE student_profiles (
  user_id        BIGINT UNSIGNED NOT NULL PRIMARY KEY,  -- FK → users.id
  student_code   VARCHAR(30) NOT NULL UNIQUE,            -- 'SV2024001'
  cohort_id      BIGINT UNSIGNED NULL,
  national_id    VARCHAR(20) NULL,
  birth_date     DATE NULL,
  gender         ENUM('male','female','other') NULL,
  address        VARCHAR(255) NULL,
  enrollment_status ENUM('studying','suspended','deferred','dropped_out','graduated')
                   NOT NULL DEFAULT 'studying',          -- #33,34,35,36
  admitted_at    DATE NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #32,33,34,35,36 Lịch sử thay đổi trạng thái học (chuyển lớp/bảo lưu/thôi học/khôi phục)
CREATE TABLE student_status_history (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id   BIGINT UNSIGNED NOT NULL,       -- FK → users.id
  change_type  ENUM('transfer_cohort','suspend','defer','dropout','restore') NOT NULL,
  from_value   VARCHAR(150) NULL,
  to_value     VARCHAR(150) NULL,
  reason       VARCHAR(255) NULL,
  changed_by   BIGINT UNSIGNED NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN III — GIẢNG VIÊN  (chức năng #41–55)
-- ############################################################################

CREATE TABLE lecturer_profiles (
  user_id        BIGINT UNSIGNED NOT NULL PRIMARY KEY,   -- FK → users.id
  lecturer_code  VARCHAR(30) NOT NULL UNIQUE,
  division_id    BIGINT UNSIGNED NULL,
  academic_title VARCHAR(60) NULL,                       -- 'ThS','TS','PGS.TS',...
  hired_at       DATE NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #45 Bằng cấp
CREATE TABLE lecturer_degrees (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lecturer_id  BIGINT UNSIGNED NOT NULL,
  degree_name  VARCHAR(150) NOT NULL,
  major        VARCHAR(150) NULL,
  school       VARCHAR(150) NULL,
  graduated_year SMALLINT UNSIGNED NULL,
  file_path    VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #46 Chứng chỉ
CREATE TABLE lecturer_certificates (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lecturer_id  BIGINT UNSIGNED NOT NULL,
  cert_name    VARCHAR(150) NOT NULL,
  issued_by    VARCHAR(150) NULL,
  issued_date  DATE NULL,
  expires_date DATE NULL,
  file_path    VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #47 Hợp đồng lao động
CREATE TABLE lecturer_contracts (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lecturer_id  BIGINT UNSIGNED NOT NULL,
  contract_no  VARCHAR(60) NOT NULL,
  contract_type ENUM('official','probation','part_time','guest') NOT NULL DEFAULT 'official',
  start_date   DATE NOT NULL,
  end_date     DATE NULL,
  salary       DECIMAL(14,2) NULL,
  file_path    VARCHAR(255) NULL,
  status       ENUM('active','expired','terminated') NOT NULL DEFAULT 'active'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #48 Lịch sử công tác
CREATE TABLE lecturer_work_history (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lecturer_id  BIGINT UNSIGNED NOT NULL,
  organization VARCHAR(150) NOT NULL,
  position     VARCHAR(150) NULL,
  start_date   DATE NULL,
  end_date     DATE NULL,
  note         VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #49 Chấm công (giảng viên/nhân viên)
CREATE TABLE staff_attendance (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      BIGINT UNSIGNED NOT NULL,
  work_date    DATE NOT NULL,
  check_in     TIME NULL,
  check_out    TIME NULL,
  status       ENUM('present','absent','leave','holiday') NOT NULL DEFAULT 'present',
  note         VARCHAR(255) NULL,
  UNIQUE KEY uniq_staff_attendance (user_id, work_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #50 Đánh giá giảng viên
CREATE TABLE lecturer_evaluations (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lecturer_id  BIGINT UNSIGNED NOT NULL,
  semester     VARCHAR(20) NOT NULL,
  score        DECIMAL(4,2) NULL,            -- thang 10
  comment      TEXT NULL,
  evaluated_by BIGINT UNSIGNED NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #52,53 Theo dõi & thống kê giờ dạy
CREATE TABLE teaching_hours_log (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lecturer_id     BIGINT UNSIGNED NOT NULL,
  class_section_id BIGINT UNSIGNED NOT NULL,
  session_date    DATE NOT NULL,
  hours           DECIMAL(4,2) NOT NULL DEFAULT 2.0,
  note            VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #54,55 Khen thưởng / Kỷ luật
CREATE TABLE lecturer_rewards_discipline (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lecturer_id  BIGINT UNSIGNED NOT NULL,
  kind         ENUM('reward','discipline') NOT NULL,
  title        VARCHAR(150) NOT NULL,
  description  VARCHAR(500) NULL,
  decided_at   DATE NULL,
  decided_by   BIGINT UNSIGNED NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN IV — CHƯƠNG TRÌNH ĐÀO TẠO (cấp Khoa)  (chức năng #56–65)
-- ############################################################################

-- #58 Quản lý chương trình đào tạo
CREATE TABLE curricula (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  major_id    BIGINT UNSIGNED NOT NULL,
  name        VARCHAR(150) NOT NULL,         -- 'CTĐT CNTT khóa 2024'
  academic_year_id BIGINT UNSIGNED NULL,
  total_credits INT UNSIGNED NOT NULL DEFAULT 120,
  status      ENUM('draft','active','retired') NOT NULL DEFAULT 'draft',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE curriculum_subjects (
  curriculum_id BIGINT UNSIGNED NOT NULL,
  subject_id    BIGINT UNSIGNED NOT NULL,
  semester_order TINYINT UNSIGNED NOT NULL DEFAULT 1,    -- học ở học kỳ thứ mấy trong CTĐT
  is_required   TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (curriculum_id, subject_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #59,71,72 Quản lý đề cương / syllabus + luồng duyệt cấp khoa
CREATE TABLE syllabi (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id   BIGINT UNSIGNED NOT NULL,
  content      MEDIUMTEXT NULL,               -- markdown, giống cấu trúc lessons
  file_path    VARCHAR(255) NULL,
  status       ENUM('draft','pending','approved','rejected') NOT NULL DEFAULT 'draft',
  submitted_by BIGINT UNSIGNED NULL,
  approved_by  BIGINT UNSIGNED NULL,
  approved_at  TIMESTAMP NULL,
  reject_reason VARCHAR(255) NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN V — HỌC PHẦN / MÔN HỌC  (chức năng #66–80)
-- ############################################################################

-- #76 Nhóm học phần
CREATE TABLE subject_groups (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(150) NOT NULL,         -- 'Tự chọn CNTT', 'Đại cương',...
  description VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #66–69,80 Môn học (giữ luồng duyệt cũ: pending_training → pending_principal → approved)
CREATE TABLE subjects (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(20)  NOT NULL UNIQUE,
  name         VARCHAR(150) NOT NULL,
  credits      TINYINT UNSIGNED NOT NULL DEFAULT 3,
  department_id BIGINT UNSIGNED NULL,
  group_id     BIGINT UNSIGNED NULL,
  description  TEXT NULL,
  status       ENUM('draft','pending_training','pending_principal','approved','rejected')
               NOT NULL DEFAULT 'draft',
  created_by   BIGINT UNSIGNED NULL,
  proposed_by  BIGINT UNSIGNED NULL,
  reject_reason VARCHAR(255) NULL,
  is_active    TINYINT(1) NOT NULL DEFAULT 1,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #70 Điều kiện tiên quyết
CREATE TABLE subject_prerequisites (
  subject_id        BIGINT UNSIGNED NOT NULL,
  prerequisite_id    BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (subject_id, prerequisite_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #73 Quản lý CLO (Chuẩn đầu ra học phần)
CREATE TABLE clos (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id  BIGINT UNSIGNED NOT NULL,
  code        VARCHAR(20) NOT NULL,           -- 'CLO1'
  description VARCHAR(500) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #74 Quản lý PLO (Chuẩn đầu ra chương trình)
CREATE TABLE plos (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  major_id    BIGINT UNSIGNED NOT NULL,
  code        VARCHAR(20) NOT NULL,           -- 'PLO1'
  description VARCHAR(500) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #75 Mapping CLO–PLO
CREATE TABLE clo_plo_mapping (
  clo_id      BIGINT UNSIGNED NOT NULL,
  plo_id      BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (clo_id, plo_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #77,78,79,96 Lớp học phần (đổi tên từ "classes" cho rõ nghĩa, có thêm
-- trọng số điểm #149-151 và link học online #96)
CREATE TABLE class_sections (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id    BIGINT UNSIGNED NOT NULL,
  name          VARCHAR(100) NOT NULL,        -- 'Java - Nhóm 01'
  capacity      SMALLINT UNSIGNED NOT NULL DEFAULT 40,
  schedule_text VARCHAR(150) NULL,            -- hiển thị nhanh: 'Thứ 2 & 4 | 07:30-09:30'
  room          VARCHAR(50) NULL,
  semester      VARCHAR(20) NOT NULL,         -- 'HK1-2024'
  start_date    DATE NULL,
  end_date      DATE NULL,
  status        ENUM('pending_approval','open','full','closed','in_progress','archived')
                NOT NULL DEFAULT 'open',
  dept_head_id  BIGINT UNSIGNED NULL,
  lecturer_id   BIGINT UNSIGNED NULL,
  meeting_link  VARCHAR(255) NULL,            -- #96: link Zoom/Meet GV tự dán (không tự tạo phòng)
  process_weight DECIMAL(3,2) NOT NULL DEFAULT 0.30,  -- #149 trọng số điểm quá trình
  midterm_weight DECIMAL(3,2) NOT NULL DEFAULT 0.30,  -- #150
  final_weight   DECIMAL(3,2) NOT NULL DEFAULT 0.40,  -- #151
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN VI — ĐĂNG KÝ MÔN HỌC  (chức năng #81–95)
-- ############################################################################

-- #82,83,84,91,92 Đăng ký / hủy / học cải thiện / học lại
CREATE TABLE enrollments (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id      BIGINT UNSIGNED NOT NULL,
  class_section_id BIGINT UNSIGNED NOT NULL,
  enroll_type     ENUM('normal','retake_improve','retake_fail') NOT NULL DEFAULT 'normal',
  status          ENUM('enrolled','cancelled') NOT NULL DEFAULT 'enrolled',
  enrolled_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #93 Đăng ký thực tập
CREATE TABLE internships (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id   BIGINT UNSIGNED NOT NULL,
  company_name VARCHAR(150) NOT NULL,
  mentor_name  VARCHAR(150) NULL,
  start_date   DATE NULL,
  end_date     DATE NULL,
  status       ENUM('registered','in_progress','completed','cancelled') NOT NULL DEFAULT 'registered',
  report_file  VARCHAR(255) NULL,
  score        DECIMAL(4,2) NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #94 Đăng ký đồ án
CREATE TABLE capstone_projects (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id    BIGINT UNSIGNED NOT NULL,
  title         VARCHAR(255) NOT NULL,
  supervisor_id BIGINT UNSIGNED NULL,         -- GV hướng dẫn (FK → users.id)
  status        ENUM('registered','in_progress','submitted','defended','passed','failed')
                NOT NULL DEFAULT 'registered',
  score         DECIMAL(4,2) NULL,
  file_path     VARCHAR(255) NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN VII — QUẢN LÝ LỚP HỌC (vận hành lớp học phần)  (chức năng #96–110)
-- ############################################################################

-- #98,99,100,101 Điểm danh — 1 phiên điểm danh GV mở, SV check-in vào phiên đó
CREATE TABLE attendance_sessions (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_section_id BIGINT UNSIGNED NOT NULL,
  session_date    DATE NOT NULL,
  method          ENUM('manual','qr','gps','faceid') NOT NULL DEFAULT 'manual',
  qr_token        VARCHAR(64) NULL,            -- #99: mã phiên dùng để sinh QR
  qr_expires_at   TIMESTAMP NULL,
  gps_lat         DECIMAL(10,7) NULL,          -- #100: tọa độ lớp học để so khoảng cách
  gps_lng         DECIMAL(10,7) NULL,
  gps_radius_m    INT UNSIGNED NULL DEFAULT 100,
  created_by      BIGINT UNSIGNED NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE attendance_records (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id  BIGINT UNSIGNED NOT NULL,
  student_id  BIGINT UNSIGNED NOT NULL,
  status      ENUM('present','absent','late','excused') NOT NULL DEFAULT 'present',
  checked_in_at TIMESTAMP NULL,
  student_lat DECIMAL(10,7) NULL,
  student_lng DECIMAL(10,7) NULL,
  distance_m  INT UNSIGNED NULL,               -- khoảng cách tính được tới gps lớp
  note        VARCHAR(255) NULL,
  UNIQUE KEY uniq_attendance (session_id, student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #109 Ghi chú lớp học (riêng tư của GV)
CREATE TABLE class_notes (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_section_id BIGINT UNSIGNED NOT NULL,
  lecturer_id     BIGINT UNSIGNED NOT NULL,
  content         TEXT NOT NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #104,105 Diễn đàn lớp học
CREATE TABLE forum_threads (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_section_id BIGINT UNSIGNED NOT NULL,
  title           VARCHAR(255) NOT NULL,
  created_by      BIGINT UNSIGNED NOT NULL,
  is_pinned       TINYINT(1) NOT NULL DEFAULT 0,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE forum_posts (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  thread_id   BIGINT UNSIGNED NOT NULL,
  user_id     BIGINT UNSIGNED NOT NULL,
  content     TEXT NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #106 Nhóm học tập
CREATE TABLE study_groups (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_section_id BIGINT UNSIGNED NOT NULL,
  name            VARCHAR(150) NOT NULL,
  created_by      BIGINT UNSIGNED NOT NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE study_group_members (
  study_group_id  BIGINT UNSIGNED NOT NULL,
  student_id      BIGINT UNSIGNED NOT NULL,
  joined_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (study_group_id, student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN VIII — HỌC LIỆU  (chức năng #111–120)  +  Bài giảng (markdown, giữ cũ)
-- ############################################################################

-- Bài giảng dạng markdown (giữ từ bản cũ — không thuộc số nào trong 168 nhưng
-- là 1 phần tự nhiên của "lớp học phần")
CREATE TABLE lessons (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_section_id BIGINT UNSIGNED NOT NULL,
  title           VARCHAR(255) NOT NULL,
  content         MEDIUMTEXT NULL,            -- markdown
  file_url        VARCHAR(255) NULL,
  sort_order      INT NOT NULL DEFAULT 1,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #111-120 Học liệu (file upload thật qua multer: PDF/Video/Slide/Audio/Ebook)
CREATE TABLE materials (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_section_id BIGINT UNSIGNED NULL,      -- NULL = tài liệu thư viện chung (#117)
  title           VARCHAR(255) NOT NULL,
  file_type       ENUM('pdf','video','slide','audio','ebook','other') NOT NULL,  -- #111-115
  file_path       VARCHAR(255) NOT NULL,
  file_size_bytes BIGINT UNSIGNED NULL,
  category        VARCHAR(80) NULL,           -- #116 Phân loại tài liệu
  uploaded_by     BIGINT UNSIGNED NOT NULL,
  is_shared       TINYINT(1) NOT NULL DEFAULT 1,    -- #118
  share_token     VARCHAR(64) NULL,
  max_downloads   INT UNSIGNED NULL,                -- #119 (NULL = không giới hạn)
  download_count  INT UNSIGNED NOT NULL DEFAULT 0,
  view_count      INT UNSIGNED NOT NULL DEFAULT 0,  -- #120
  status          ENUM('active','archived') NOT NULL DEFAULT 'active',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN IX — BÀI TẬP  (chức năng #121–130)
-- ############################################################################

CREATE TABLE assignments (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_section_id BIGINT UNSIGNED NOT NULL,
  title           VARCHAR(255) NOT NULL,
  description     TEXT NULL,
  attachment_path VARCHAR(255) NULL,          -- #125 GV đính kèm file đề bài
  due_at          TIMESTAMP NULL,             -- #124
  max_score       DECIMAL(4,2) NOT NULL DEFAULT 10,
  allow_late      TINYINT(1) NOT NULL DEFAULT 0,
  status          ENUM('open','closed') NOT NULL DEFAULT 'open',
  created_by      BIGINT UNSIGNED NOT NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #126,127,128,130 Nộp bài / chấm / nhận xét / kiểm tra đạo văn (similarity nội bộ)
CREATE TABLE assignment_submissions (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assignment_id   BIGINT UNSIGNED NOT NULL,
  student_id      BIGINT UNSIGNED NOT NULL,
  submitted_text  MEDIUMTEXT NULL,
  file_path       VARCHAR(255) NULL,
  submitted_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_late         TINYINT(1) NOT NULL DEFAULT 0,
  score           DECIMAL(4,2) NULL,
  feedback        TEXT NULL,
  similarity_score DECIMAL(5,2) NULL,         -- #130: % giống bài khác trong cùng assignment
  similarity_with  BIGINT UNSIGNED NULL,      -- submission_id giống nhất (nếu có)
  graded_by       BIGINT UNSIGNED NULL,
  graded_at       TIMESTAMP NULL,
  UNIQUE KEY uniq_submission (assignment_id, student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #129 Chấm theo Rubric
CREATE TABLE rubrics (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assignment_id BIGINT UNSIGNED NOT NULL,
  title         VARCHAR(150) NOT NULL DEFAULT 'Rubric chấm điểm'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE rubric_criteria (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rubric_id   BIGINT UNSIGNED NOT NULL,
  name        VARCHAR(150) NOT NULL,
  max_points  DECIMAL(4,2) NOT NULL DEFAULT 10,
  sort_order  INT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE submission_rubric_scores (
  submission_id BIGINT UNSIGNED NOT NULL,
  criteria_id   BIGINT UNSIGNED NOT NULL,
  score         DECIMAL(4,2) NOT NULL DEFAULT 0,
  comment       VARCHAR(255) NULL,
  PRIMARY KEY (submission_id, criteria_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN X — QUIZ & THI TRỰC TUYẾN  (chức năng #131–145)
-- ############################################################################

-- #131,132 Ngân hàng câu hỏi (tách khỏi 1-exam-1-question như bản cũ, dùng lại được)
CREATE TABLE question_bank (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id    BIGINT UNSIGNED NULL,
  type          ENUM('mcq','essay') NOT NULL DEFAULT 'mcq',   -- #136,137,138
  content       TEXT NOT NULL,
  options_json  JSON NULL,                    -- mảng đáp án (mcq)
  correct_index TINYINT UNSIGNED NULL,        -- index đáp án đúng (mcq)
  difficulty    ENUM('easy','medium','hard') NOT NULL DEFAULT 'medium',  -- #132
  tags          VARCHAR(255) NULL,
  status        ENUM('active','archived') NOT NULL DEFAULT 'active',
  created_by    BIGINT UNSIGNED NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #135,138,139,140,144 Đề thi/Quiz
CREATE TABLE exams (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_section_id BIGINT UNSIGNED NOT NULL,
  title           VARCHAR(255) NOT NULL,
  exam_type       ENUM('quiz','midterm','final','mixed') NOT NULL DEFAULT 'quiz',
  duration        SMALLINT UNSIGNED NOT NULL DEFAULT 30,    -- phút
  start_time      TIMESTAMP NOT NULL,
  end_time        TIMESTAMP NOT NULL,
  status          ENUM('upcoming','active','ended') NOT NULL DEFAULT 'upcoming',
  shuffle_questions TINYINT(1) NOT NULL DEFAULT 0,         -- #133
  lock_browser    TINYINT(1) NOT NULL DEFAULT 0,           -- #140 yêu cầu fullscreen
  passing_score   DECIMAL(4,2) NOT NULL DEFAULT 5,
  max_attempts    TINYINT UNSIGNED NOT NULL DEFAULT 1,
  is_published_result TINYINT(1) NOT NULL DEFAULT 0,       -- #144 Công bố kết quả
  created_by      BIGINT UNSIGNED NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #131,134 Junction để 1 câu hỏi dùng lại cho nhiều đề (sinh đề tự động chọn ngẫu nhiên vào đây)
CREATE TABLE exam_questions (
  exam_id      BIGINT UNSIGNED NOT NULL,
  question_id  BIGINT UNSIGNED NOT NULL,
  sort_order   INT NOT NULL DEFAULT 1,
  PRIMARY KEY (exam_id, question_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE exam_attempts (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id     BIGINT UNSIGNED NOT NULL,
  student_id  BIGINT UNSIGNED NOT NULL,
  started_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_attempt (exam_id, student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #142,143,144,145 Kết quả thi (đổi tên "grades" cũ → exam_results, tránh nhầm
-- với course_grades ở Phần XI là điểm TỔNG KẾT cả môn)
CREATE TABLE exam_results (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id      BIGINT UNSIGNED NOT NULL,
  exam_id         BIGINT UNSIGNED NOT NULL,
  class_section_id BIGINT UNSIGNED NOT NULL,
  answers_json    JSON NULL,                 -- mảng index đáp án SV chọn (mcq)
  essay_answer    MEDIUMTEXT NULL,            -- #137 bài tự luận
  score           DECIMAL(4,2) NULL,
  max_score       DECIMAL(4,2) NOT NULL DEFAULT 10,
  correct_count   SMALLINT UNSIGNED NULL,
  total_questions SMALLINT UNSIGNED NULL,
  status          ENUM('pass','fail','pending_grading') NOT NULL DEFAULT 'pending_grading',
  time_spent      INT UNSIGNED NULL,          -- giây
  submitted_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  graded_by       BIGINT UNSIGNED NULL,       -- #143 chấm thủ công (tự luận)
  graded_at       TIMESTAMP NULL,
  UNIQUE KEY uniq_result (exam_id, student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #139 Chống gian lận — log sự kiện thật từ trình duyệt (rời tab, thoát fullscreen,...)
CREATE TABLE anti_cheat_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id     BIGINT UNSIGNED NOT NULL,
  student_id  BIGINT UNSIGNED NOT NULL,
  event_type  ENUM('tab_blur','fullscreen_exit','copy_attempt','right_click','dev_tools','other')
              NOT NULL,
  occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #145 Phúc khảo
CREATE TABLE regrade_requests (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_result_id BIGINT UNSIGNED NOT NULL,
  student_id    BIGINT UNSIGNED NOT NULL,
  reason        VARCHAR(500) NOT NULL,
  status        ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  new_score     DECIMAL(4,2) NULL,
  resolved_by   BIGINT UNSIGNED NULL,
  resolved_at   TIMESTAMP NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN XI — ĐIỂM SỐ TỔNG KẾT MÔN HỌC  (chức năng #146–155)
-- ############################################################################

-- #146,149,150,151,152,153 Điểm tổng kết 1 SV trong 1 lớp học phần (không phải
-- điểm 1 bài quiz — đây là điểm CUỐI CÙNG của cả môn, GV/Phòng ĐT nhập tay)
CREATE TABLE course_grades (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id       BIGINT UNSIGNED NOT NULL,
  class_section_id BIGINT UNSIGNED NOT NULL,
  process_score    DECIMAL(4,2) NULL,         -- #149
  midterm_score    DECIMAL(4,2) NULL,         -- #150
  final_score      DECIMAL(4,2) NULL,         -- #151
  total_score      DECIMAL(4,2) NULL,         -- tính theo trọng số class_sections
  letter_grade     VARCHAR(2) NULL,           -- A+/A/B+/...  #152,153
  gpa4_point       DECIMAL(3,2) NULL,
  status           ENUM('in_progress','pass','fail') NOT NULL DEFAULT 'in_progress',
  is_published     TINYINT(1) NOT NULL DEFAULT 0,
  updated_by       BIGINT UNSIGNED NULL,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_course_grade (student_id, class_section_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- #154,155 Bảng điểm học kỳ/toàn khóa: KHÔNG cần bảng riêng — là truy vấn
-- JOIN course_grades + class_sections + subjects theo student_id (lọc thêm
-- theo semester nếu muốn xem riêng 1 học kỳ).

-- ############################################################################
-- PHẦN XII — TÀI CHÍNH  (chức năng #156–162)
-- ############################################################################

-- #156 Quản lý học phí (đơn giá theo tín chỉ, áp dụng theo năm học/ngành)
CREATE TABLE tuition_rates (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  academic_year_id BIGINT UNSIGNED NOT NULL,
  major_id         BIGINT UNSIGNED NULL,      -- NULL = áp dụng chung toàn trường
  price_per_credit DECIMAL(12,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #156,158 Học phí từng SV theo từng học kỳ + công nợ
CREATE TABLE student_tuition (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id   BIGINT UNSIGNED NOT NULL,
  semester     VARCHAR(20) NOT NULL,
  total_credits SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  amount_due   DECIMAL(14,2) NOT NULL DEFAULT 0,
  amount_paid  DECIMAL(14,2) NOT NULL DEFAULT 0,   -- cache, đối chiếu với SUM(payments)
  due_date     DATE NULL,
  status       ENUM('unpaid','partial','paid','overdue') NOT NULL DEFAULT 'unpaid',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_student_tuition (student_id, semester)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #157,160 Thu học phí / Thanh toán
-- LƯU Ý THẬT: 'online' chỉ hoạt động ở chế độ TEST/giả lập trừ khi cấu hình
-- API key thật của cổng thanh toán (VNPay/Momo/Stripe...) trong system_settings.
CREATE TABLE payments (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_tuition_id BIGINT UNSIGNED NOT NULL,
  amount           DECIMAL(14,2) NOT NULL,
  method           ENUM('cash','bank_transfer','online_test') NOT NULL DEFAULT 'cash',
  status           ENUM('pending','success','failed') NOT NULL DEFAULT 'success',
  transaction_ref  VARCHAR(100) NULL,
  is_test_mode     TINYINT(1) NOT NULL DEFAULT 1,
  created_by       BIGINT UNSIGNED NULL,      -- kế toán ghi nhận (NULL nếu SV tự thanh toán online)
  paid_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #159 Hóa đơn (PDF thật, KHÔNG phải hóa đơn điện tử hợp lệ thuế vụ)
CREATE TABLE invoices (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id  BIGINT UNSIGNED NOT NULL,
  invoice_no  VARCHAR(40) NOT NULL UNIQUE,
  pdf_path    VARCHAR(255) NULL,
  issued_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- #161 Hoàn học phí
CREATE TABLE refunds (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_tuition_id BIGINT UNSIGNED NOT NULL,
  amount            DECIMAL(14,2) NOT NULL,
  reason            VARCHAR(255) NULL,
  status            ENUM('pending','approved','rejected','paid') NOT NULL DEFAULT 'pending',
  approved_by       BIGINT UNSIGNED NULL,
  processed_at      TIMESTAMP NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ############################################################################
-- PHẦN XIII (#163-168) dùng chung dữ liệu ở trên (không cần bảng riêng) +
-- CÁC BẢNG DÙNG CHUNG TOÀN HỆ THỐNG (đề xuất, thông báo)
-- ############################################################################

CREATE TABLE proposals (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type             ENUM('open_class','new_subject') NOT NULL DEFAULT 'open_class',
  subject_id       BIGINT UNSIGNED NULL,
  requested_classes TINYINT UNSIGNED NULL,
  requested_by     BIGINT UNSIGNED NOT NULL,
  status           ENUM('pending_training','approved','rejected') NOT NULL DEFAULT 'pending_training',
  note             VARCHAR(500) NULL,
  resolved_by      BIGINT UNSIGNED NULL,
  resolved_at      TIMESTAMP NULL,
  reject_reason    VARCHAR(255) NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE announcements (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(255) NOT NULL,
  content      TEXT NOT NULL,
  type         VARCHAR(30) NOT NULL DEFAULT 'general',
  target_roles VARCHAR(255) NULL,             -- CSV role code, NULL = tất cả
  is_pinned    TINYINT(1) NOT NULL DEFAULT 0,
  created_by   BIGINT UNSIGNED NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NOT NULL,
  message     VARCHAR(500) NOT NULL,
  type        VARCHAR(40) NOT NULL DEFAULT 'info',
  is_read     TINYINT(1) NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user (user_id, is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
--  KHÓA NGOẠI (FOREIGN KEYS) — khai báo sau cùng để không phụ thuộc thứ tự
--  tạo bảng ở trên. Quy ước ON DELETE:
--   - RESTRICT (mặc định khi không ghi rõ): chặn xoá nếu còn bị tham chiếu
--   - SET NULL: cho phép xoá, chỉ gỡ liên kết (dùng cho người phụ trách/optional)
--   - CASCADE: xoá cha thì xoá luôn con (chỉ dùng cho bảng "con phụ" rõ ràng)
-- ============================================================================

-- ── roles / permissions ──────────────────────────────────────────────────
ALTER TABLE role_permissions
  ADD CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE;

ALTER TABLE users
  ADD CONSTRAINT fk_users_role FOREIGN KEY (role) REFERENCES roles(code) ON DELETE RESTRICT;

ALTER TABLE password_resets
  ADD CONSTRAINT fk_pwreset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE otp_codes
  ADD CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE activity_logs
  ADD CONSTRAINT fk_actlog_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE system_settings
  ADD CONSTRAINT fk_settings_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE backups
  ADD CONSTRAINT fk_backup_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

-- ── cơ cấu đào tạo / sinh viên ────────────────────────────────────────────
ALTER TABLE departments
  ADD CONSTRAINT fk_dept_dean FOREIGN KEY (dean_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE divisions
  ADD CONSTRAINT fk_div_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT,
  ADD CONSTRAINT fk_div_head FOREIGN KEY (head_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE majors
  ADD CONSTRAINT fk_major_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT;

ALTER TABLE student_cohorts
  ADD CONSTRAINT fk_cohort_major FOREIGN KEY (major_id) REFERENCES majors(id) ON DELETE RESTRICT,
  ADD CONSTRAINT fk_cohort_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT,
  ADD CONSTRAINT fk_cohort_advisor FOREIGN KEY (advisor_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE student_profiles
  ADD CONSTRAINT fk_sprofile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_sprofile_cohort FOREIGN KEY (cohort_id) REFERENCES student_cohorts(id) ON DELETE SET NULL;

ALTER TABLE student_status_history
  ADD CONSTRAINT fk_sshist_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_sshist_changer FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL;

-- ── giảng viên ────────────────────────────────────────────────────────────
ALTER TABLE lecturer_profiles
  ADD CONSTRAINT fk_lprofile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_lprofile_div FOREIGN KEY (division_id) REFERENCES divisions(id) ON DELETE SET NULL;

ALTER TABLE lecturer_degrees
  ADD CONSTRAINT fk_ldeg_lect FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE lecturer_certificates
  ADD CONSTRAINT fk_lcert_lect FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE lecturer_contracts
  ADD CONSTRAINT fk_lcontract_lect FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE lecturer_work_history
  ADD CONSTRAINT fk_lwork_lect FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE staff_attendance
  ADD CONSTRAINT fk_satt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE lecturer_evaluations
  ADD CONSTRAINT fk_leval_lect FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_leval_by FOREIGN KEY (evaluated_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE teaching_hours_log
  ADD CONSTRAINT fk_thours_lect FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_thours_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE;

ALTER TABLE lecturer_rewards_discipline
  ADD CONSTRAINT fk_lrd_lect FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_lrd_by FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL;

-- ── chương trình đào tạo cấp khoa ─────────────────────────────────────────
ALTER TABLE curricula
  ADD CONSTRAINT fk_curr_major FOREIGN KEY (major_id) REFERENCES majors(id) ON DELETE RESTRICT,
  ADD CONSTRAINT fk_curr_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE SET NULL;

ALTER TABLE curriculum_subjects
  ADD CONSTRAINT fk_cs_curr FOREIGN KEY (curriculum_id) REFERENCES curricula(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_cs_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE RESTRICT;

ALTER TABLE syllabi
  ADD CONSTRAINT fk_syll_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_syll_submitter FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_syll_approver FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL;

-- ── học phần ──────────────────────────────────────────────────────────────
ALTER TABLE subjects
  ADD CONSTRAINT fk_subj_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_subj_group FOREIGN KEY (group_id) REFERENCES subject_groups(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_subj_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_subj_proposer FOREIGN KEY (proposed_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE subject_prerequisites
  ADD CONSTRAINT fk_sp_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_sp_prereq FOREIGN KEY (prerequisite_id) REFERENCES subjects(id) ON DELETE CASCADE;

ALTER TABLE clos
  ADD CONSTRAINT fk_clo_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE;

ALTER TABLE plos
  ADD CONSTRAINT fk_plo_major FOREIGN KEY (major_id) REFERENCES majors(id) ON DELETE CASCADE;

ALTER TABLE clo_plo_mapping
  ADD CONSTRAINT fk_cpm_clo FOREIGN KEY (clo_id) REFERENCES clos(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_cpm_plo FOREIGN KEY (plo_id) REFERENCES plos(id) ON DELETE CASCADE;

ALTER TABLE class_sections
  ADD CONSTRAINT fk_cls_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE RESTRICT,
  ADD CONSTRAINT fk_cls_depthead FOREIGN KEY (dept_head_id) REFERENCES users(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_cls_lecturer FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE SET NULL;

-- ── đăng ký môn học ───────────────────────────────────────────────────────
ALTER TABLE enrollments
  ADD CONSTRAINT fk_enr_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_enr_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE;

ALTER TABLE internships
  ADD CONSTRAINT fk_intern_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE capstone_projects
  ADD CONSTRAINT fk_capstone_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_capstone_supervisor FOREIGN KEY (supervisor_id) REFERENCES users(id) ON DELETE SET NULL;

-- ── vận hành lớp học phần ─────────────────────────────────────────────────
ALTER TABLE attendance_sessions
  ADD CONSTRAINT fk_asess_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_asess_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE attendance_records
  ADD CONSTRAINT fk_arec_session FOREIGN KEY (session_id) REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_arec_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE class_notes
  ADD CONSTRAINT fk_cnote_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_cnote_lect FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE forum_threads
  ADD CONSTRAINT fk_fthread_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_fthread_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE forum_posts
  ADD CONSTRAINT fk_fpost_thread FOREIGN KEY (thread_id) REFERENCES forum_threads(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_fpost_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE study_groups
  ADD CONSTRAINT fk_sgroup_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_sgroup_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE study_group_members
  ADD CONSTRAINT fk_sgm_group FOREIGN KEY (study_group_id) REFERENCES study_groups(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_sgm_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE;

-- ── học liệu ──────────────────────────────────────────────────────────────
ALTER TABLE lessons
  ADD CONSTRAINT fk_lesson_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE;

ALTER TABLE materials
  ADD CONSTRAINT fk_mat_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_mat_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE;

-- ── bài tập ───────────────────────────────────────────────────────────────
ALTER TABLE assignments
  ADD CONSTRAINT fk_assign_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_assign_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE assignment_submissions
  ADD CONSTRAINT fk_sub_assign FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_sub_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_sub_grader FOREIGN KEY (graded_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE rubrics
  ADD CONSTRAINT fk_rubric_assign FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE;

ALTER TABLE rubric_criteria
  ADD CONSTRAINT fk_rcrit_rubric FOREIGN KEY (rubric_id) REFERENCES rubrics(id) ON DELETE CASCADE;

ALTER TABLE submission_rubric_scores
  ADD CONSTRAINT fk_srs_submission FOREIGN KEY (submission_id) REFERENCES assignment_submissions(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_srs_criteria FOREIGN KEY (criteria_id) REFERENCES rubric_criteria(id) ON DELETE CASCADE;

-- ── quiz & thi ────────────────────────────────────────────────────────────
ALTER TABLE question_bank
  ADD CONSTRAINT fk_qb_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_qb_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE exams
  ADD CONSTRAINT fk_exam_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_exam_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE exam_questions
  ADD CONSTRAINT fk_eq_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_eq_question FOREIGN KEY (question_id) REFERENCES question_bank(id) ON DELETE CASCADE;

ALTER TABLE exam_attempts
  ADD CONSTRAINT fk_ea_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_ea_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE exam_results
  ADD CONSTRAINT fk_er_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_er_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_er_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_er_grader FOREIGN KEY (graded_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE anti_cheat_logs
  ADD CONSTRAINT fk_acl_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_acl_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE regrade_requests
  ADD CONSTRAINT fk_rr_result FOREIGN KEY (exam_result_id) REFERENCES exam_results(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_rr_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_rr_resolver FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL;

-- ── điểm tổng kết ─────────────────────────────────────────────────────────
ALTER TABLE course_grades
  ADD CONSTRAINT fk_cg_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_cg_class FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_cg_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL;

-- ── tài chính ─────────────────────────────────────────────────────────────
ALTER TABLE tuition_rates
  ADD CONSTRAINT fk_trate_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_trate_major FOREIGN KEY (major_id) REFERENCES majors(id) ON DELETE CASCADE;

ALTER TABLE student_tuition
  ADD CONSTRAINT fk_stuition_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE payments
  ADD CONSTRAINT fk_pay_tuition FOREIGN KEY (student_tuition_id) REFERENCES student_tuition(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_pay_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE invoices
  ADD CONSTRAINT fk_inv_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE;

ALTER TABLE refunds
  ADD CONSTRAINT fk_refund_tuition FOREIGN KEY (student_tuition_id) REFERENCES student_tuition(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_refund_approver FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL;

-- ── dùng chung ────────────────────────────────────────────────────────────
ALTER TABLE proposals
  ADD CONSTRAINT fk_prop_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_prop_requester FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_prop_resolver FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE announcements
  ADD CONSTRAINT fk_ann_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE notifications
  ADD CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- ============================================================================
-- HẾT FILE — Tổng cộng ~68 bảng. Xem TRACKING_168.md để biết bảng nào tương
-- ứng chức năng nào, và chức năng nào còn cần làm thêm API/giao diện.
-- ============================================================================
