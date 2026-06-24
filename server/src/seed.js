/**
 * ============================================================================
 *  seed.js — Script seed dữ liệu mẫu cho database "unilms"
 * ============================================================================
 *  CÁCH CHẠY:
 *    1) npm install
 *    2) copy .env.example -> .env, điền thông tin kết nối MySQL
 *    3) Đã chạy schema_fixed.sql để tạo DB + bảng (CHƯA có dữ liệu)
 *    4) npm run seed   (hoặc: node seed.js)
 *
 *  GHI CHÚ:
 *  - Mật khẩu mọi tài khoản mẫu = giá trị SEED_DEFAULT_PASSWORD trong .env
 *    (mặc định "123456"), được hash bằng bcrypt TRƯỚC khi lưu — đúng yêu cầu
 *    bảo mật ghi trong schema_fixed.sql (không lưu plaintext).
 *  - Script tự dò để TRUNCATE (xoá sạch) toàn bộ bảng trước khi seed lại,
 *    giúp chạy lại nhiều lần không bị lỗi trùng UNIQUE KEY.
 *  - Thứ tự insert đi đúng theo thứ tự khai báo FOREIGN KEY ở cuối file
 *    schema_fixed.sql (cha trước, con sau) để không vi phạm ràng buộc khoá
 *    ngoại.
 *  - Toàn bộ ID được lấy qua `result.insertId` (mysql2 bulk insert trả về id
 *    của dòng ĐẦU TIÊN khi insert nhiều dòng cùng lúc bằng cú pháp
 *    `VALUES ?`); vì bảng được TRUNCATE (reset AUTO_INCREMENT về 1) ngay
 *    trước khi seed nên các id luôn liên tục — an toàn để cộng dồn.
 * ============================================================================
 */


const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

// ----------------------------------------------------------------------------
// 1) KẾT NỐI DATABASE
// ----------------------------------------------------------------------------
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'unilms',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
});

const DEFAULT_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || '123456';

// ----------------------------------------------------------------------------
// 2) HÀM TIỆN ÍCH (helpers) DÙNG CHUNG CHO TOÀN BỘ SCRIPT
// ----------------------------------------------------------------------------

/** Số nguyên ngẫu nhiên trong đoạn [min, max] (bao gồm cả 2 đầu) */
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Số thực ngẫu nhiên trong đoạn [min, max], làm tròn `digits` chữ số thập phân */
function randFloat(min, max, digits = 2) {
  const v = Math.random() * (max - min) + min;
  return Number(v.toFixed(digits));
}

/** Lấy ngẫu nhiên 1 phần tử trong mảng */
function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

/** Lấy ngẫu nhiên N phần tử KHÔNG trùng nhau trong mảng */
function pickMany(arr, n) {
  const copy = [...arr];
  const result = [];
  n = Math.min(n, copy.length);
  for (let i = 0; i < n; i++) {
    const idx = randInt(0, copy.length - 1);
    result.push(copy[idx]);
    copy.splice(idx, 1);
  }
  return result;
}

/** Có xảy ra hay không, theo xác suất phần trăm (0-100) */
function chance(percent) {
  return Math.random() * 100 < percent;
}

/** Cộng thêm `days` ngày vào 1 mốc Date, trả về Date mới */
function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Format Date -> 'YYYY-MM-DD' (dùng cho cột DATE) */
function toDateStr(d) {
  return d.toISOString().slice(0, 10);
}

/** Format Date -> 'YYYY-MM-DD HH:MM:SS' (dùng cho cột DATETIME/TIMESTAMP) */
function toDateTimeStr(d) {
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * Bulk insert nhiều dòng cùng lúc, trả về mảng id (BIGINT AUTO_INCREMENT)
 * tương ứng với từng dòng đã insert — dựa trên insertId của dòng đầu tiên
 * (vì bảng đã được TRUNCATE nên id luôn liên tục, không bị hổng).
 */
async function bulkInsert(conn, table, columns, rows) {
  if (!rows || rows.length === 0) return [];
  const sql = `INSERT INTO \`${table}\` (${columns.map((c) => `\`${c}\``).join(', ')}) VALUES ?`;
  const [result] = await conn.query(sql, [rows]);
  const firstId = result.insertId;
  return rows.map((_, i) => firstId + i);
}

/** Insert nhiều dòng vào bảng KHÔNG có cột id tự tăng (bảng nối, khoá kép) */
async function bulkInsertNoId(conn, table, columns, rows) {
  if (!rows || rows.length === 0) return;
  const sql = `INSERT INTO \`${table}\` (${columns.map((c) => `\`${c}\``).join(', ')}) VALUES ?`;
  await conn.query(sql, [rows]);
}

// ----------------------------------------------------------------------------
// 3) DỮ LIỆU NGUỒN ĐỂ SINH TÊN NGƯỜI / ĐỊA CHỈ / CÔNG TY TIẾNG VIỆT
// ----------------------------------------------------------------------------
const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô', 'Dương', 'Lý'];
const TEN_DEM_NAM = ['Văn', 'Hữu', 'Đức', 'Minh', 'Quốc', 'Thành', 'Công', 'Anh', 'Xuân', 'Trọng'];
const TEN_DEM_NU = ['Thị', 'Ngọc', 'Thu', 'Phương', 'Kim', 'Diệu', 'Hồng', 'Thanh', 'Bích', 'Mỹ'];
const TEN_NAM = ['An', 'Bình', 'Cường', 'Dũng', 'Đạt', 'Hải', 'Hùng', 'Khang', 'Khoa', 'Long', 'Minh', 'Nam', 'Phong', 'Quân', 'Sơn', 'Tài', 'Thắng', 'Tuấn', 'Việt', 'Vinh'];
const TEN_NU = ['Anh', 'Chi', 'Dung', 'Giang', 'Hà', 'Hoa', 'Huyền', 'Lan', 'Linh', 'Mai', 'My', 'Ngân', 'Nhi', 'Phương', 'Quỳnh', 'Thảo', 'Trang', 'Trinh', 'Vy', 'Yến'];
const DIA_CHI_DUONG = ['Lê Lợi', 'Trần Hưng Đạo', 'Nguyễn Huệ', 'Cách Mạng Tháng 8', 'Điện Biên Phủ', 'Hai Bà Trưng', 'Nguyễn Trãi', 'Lý Thường Kiệt', 'Phan Đăng Lưu', 'Võ Văn Tần'];
const DIA_CHI_QUAN = ['Quận 1', 'Quận 3', 'Quận 5', 'Quận 7', 'Quận 10', 'Bình Thạnh', 'Gò Vấp', 'Tân Bình', 'Thủ Đức'];
const CONG_TY_THUC_TAP = ['Công ty TNHH FPT Software', 'Công ty CP VNG', 'Công ty TNHH Tiki', 'Ngân hàng TMCP Á Châu (ACB)', 'Công ty TNHH KMS Technology', 'Công ty CP Misa', 'Tập đoàn VinGroup', 'Công ty TNHH Samsung Electronics Việt Nam', 'Công ty CP Thế Giới Di Động', 'Công ty TNHH NashTech Việt Nam'];

let usedUsernames = new Set();

/** Sinh 1 người (họ tên đầy đủ + giới tính), trả về { fullName, gender } */
function genPerson() {
  const gender = chance(50) ? 'male' : 'female';
  const ho = pick(HO);
  const tenDem = gender === 'male' ? pick(TEN_DEM_NAM) : pick(TEN_DEM_NU);
  const ten = gender === 'male' ? pick(TEN_NAM) : pick(TEN_NU);
  return { fullName: `${ho} ${tenDem} ${ten}`, gender };
}

/** Bỏ dấu tiếng Việt — dùng để tự sinh username/email không dấu */
function removeVietnameseTones(str) {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/** Sinh username duy nhất từ họ tên + tiền tố vai trò + số thứ tự */
function genUsername(fullName, prefix, index) {
  const parts = removeVietnameseTones(fullName).toLowerCase().split(' ');
  const last = parts[parts.length - 1];
  let base = `${prefix}.${last}${index}`;
  let final = base;
  let n = 1;
  while (usedUsernames.has(final)) {
    final = `${base}${n}`;
    n++;
  }
  usedUsernames.add(final);
  return final;
}

function genEmail(username) {
  return `${username}@unilms.edu.vn`;
}

// ----------------------------------------------------------------------------
// 4) HẰNG SỐ CẤU HÌNH SỐ LƯỢNG DỮ LIỆU MẪU (chỉnh ở đây nếu muốn nhiều/ít hơn)
// ----------------------------------------------------------------------------
const COUNT = {
  TRAINING_STAFF: 2,      // Nhân viên phòng đào tạo
  HR_STAFF: 2,             // Nhân viên phòng nhân sự
  ACCOUNTANT: 2,           // Kế toán
  LECTURERS_PER_DIVISION: 2,
  STUDENTS_PER_COHORT: 6,
  SUBJECTS: 24,
  CLASS_SECTIONS_PER_SUBJECT_MIN: 1,
  CLASS_SECTIONS_PER_SUBJECT_MAX: 2,
};

// ============================================================================
//  HÀM CHÍNH — chạy tuần tự theo đúng PHẦN I -> PHẦN XIII của schema_fixed.sql
// ============================================================================
async function main() {
  const conn = await pool.getConnection();
  console.log('✓ Đã kết nối MySQL.');

  try {
    await resetAllTables(conn);

    // Mỗi seedPhanX() trả về 1 object chứa các id/đối tượng cần dùng cho phần sau
    const p1 = await seedPhanI_HeThong(conn);
    const p2 = await seedPhanII_CoCauDaoTao(conn, p1);
    const p3 = await seedPhanIII_GiangVien(conn, p1, p2);
    const p4_5 = await seedPhanIV_V_ChuongTrinhMonHoc(conn, p1, p2);
    const p6 = await seedPhanVI_DangKy(conn, p1, p2, p4_5);
    const p7 = await seedPhanVII_VanHanhLop(conn, p1, p2, p3, p4_5);
    const p8 = await seedPhanVIII_HocLieu(conn, p1, p4_5);
    const p9 = await seedPhanIX_BaiTap(conn, p1, p2, p4_5, p6);
    const p10 = await seedPhanX_QuizThi(conn, p1, p2, p4_5, p6);
    await seedPhanXI_DiemTongKet(conn, p1, p2, p4_5, p6);
    await seedPhanXII_TaiChinh(conn, p1, p2);
    await seedPhanXIII_DungChung(conn, p1, p4_5);
    await seedTeachingHoursLog(conn, p3, p4_5);

    console.log('\n========================================================');
    console.log('🎉 SEED DỮ LIỆU MẪU HOÀN TẤT THÀNH CÔNG!');
    console.log(`👉 Đăng nhập thử: username "admin" / mật khẩu "${DEFAULT_PASSWORD}"`);
    console.log('========================================================\n');
  } catch (err) {
    console.error('\n❌ LỖI khi seed dữ liệu:', err);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}

/**
 * Xoá sạch dữ liệu cũ trong TẤT CẢ các bảng (giữ nguyên cấu trúc bảng) và
 * reset AUTO_INCREMENT về 1, để mỗi lần chạy `npm run seed` đều cho kết quả
 * giống nhau, không bị lỗi trùng UNIQUE KEY khi chạy lại nhiều lần.
 * Tắt FOREIGN_KEY_CHECKS tạm thời vì các bảng tham chiếu chéo nhau.
 */
async function resetAllTables(conn) {
  console.log('→ Đang xoá dữ liệu cũ (TRUNCATE) để seed lại từ đầu...');
  const tables = [
    // thứ tự không quan trọng vì đã tắt FOREIGN_KEY_CHECKS
    'notifications', 'announcements', 'proposals',
    'refunds', 'invoices', 'payments', 'student_tuition', 'tuition_rates',
    'course_grades',
    'regrade_requests', 'anti_cheat_logs', 'exam_results', 'exam_attempts',
    'exam_questions', 'exams', 'question_bank',
    'submission_rubric_scores', 'rubric_criteria', 'rubrics',
    'assignment_submissions', 'assignments',
    'materials', 'lessons',
    'study_group_members', 'study_groups', 'forum_posts', 'forum_threads',
    'class_notes', 'attendance_records', 'attendance_sessions',
    'teaching_hours_log',
    'capstone_projects', 'internships', 'enrollments',
    'class_sections',
    'clo_plo_mapping', 'plos', 'clos', 'subject_prerequisites', 'subjects',
    'subject_groups', 'syllabi', 'curriculum_subjects', 'curricula',
    'lecturer_rewards_discipline', 'teaching_hours_log',
    'lecturer_evaluations', 'staff_attendance', 'lecturer_work_history',
    'lecturer_contracts', 'lecturer_certificates', 'lecturer_degrees',
    'lecturer_profiles',
    'student_status_history', 'student_profiles', 'student_cohorts',
    'academic_years', 'majors', 'divisions', 'departments',
    'backups', 'system_menus', 'system_settings', 'activity_logs',
    'otp_codes', 'password_resets',
    'users', 'role_permissions', 'permissions', 'roles',
  ];
  await conn.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const t of tables) {
    await conn.query(`TRUNCATE TABLE \`${t}\``);
  }
  await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  console.log('✓ Đã xoá xong dữ liệu cũ.');
}

// ============================================================================
//  PHẦN I — HỆ THỐNG & QUẢN TRỊ (roles, permissions, users, settings, menus...)
// ============================================================================
async function seedPhanI_HeThong(conn) {
  console.log('\n[PHẦN I] Hệ thống & Quản trị...');

  // ---- 1. roles -------------------------------------------------------------
  const roleRows = [
    ['admin', 'Quản trị hệ thống', 'Toàn quyền quản trị hệ thống UniLMS', 1],
    ['principal', 'Hiệu trưởng', 'Phê duyệt cấp cao, xem báo cáo toàn trường', 1],
    ['training', 'Phòng Đào tạo', 'Quản lý chương trình đào tạo, lớp học phần', 1],
    ['hr', 'Phòng Nhân sự', 'Quản lý hồ sơ giảng viên/nhân viên', 1],
    ['accountant', 'Kế toán', 'Quản lý học phí, thanh toán, hoá đơn', 1],
    ['dept_head', 'Trưởng khoa', 'Quản lý khoa, duyệt môn học/lớp học phần', 0],
    ['lecturer', 'Giảng viên', 'Giảng dạy, chấm điểm, quản lý lớp học phần', 0],
    ['student', 'Sinh viên', 'Học tập, đăng ký môn học, làm bài', 0],
  ];
  await bulkInsertNoId(conn, 'roles', ['code', 'name', 'description', 'is_system'], roleRows);
  console.log(`  ✓ roles: ${roleRows.length} dòng`);

  // ---- 2. permissions ---------------------------------------------------------
  const permDefs = [
    ['user.manage', 'Quản lý tài khoản người dùng', 'Hệ thống'],
    ['role.manage', 'Quản lý vai trò & phân quyền', 'Hệ thống'],
    ['system.config', 'Cấu hình hệ thống', 'Hệ thống'],
    ['backup.manage', 'Sao lưu / Khôi phục dữ liệu', 'Hệ thống'],
    ['student.manage', 'Quản lý hồ sơ sinh viên', 'Sinh viên'],
    ['student.status.change', 'Thay đổi trạng thái học của sinh viên', 'Sinh viên'],
    ['lecturer.manage', 'Quản lý hồ sơ giảng viên', 'Giảng viên'],
    ['lecturer.evaluate', 'Đánh giá giảng viên', 'Giảng viên'],
    ['subject.manage', 'Quản lý môn học', 'Học phần'],
    ['subject.approve', 'Phê duyệt môn học', 'Học phần'],
    ['class.manage', 'Quản lý lớp học phần', 'Lớp học phần'],
    ['class.approve', 'Phê duyệt mở lớp học phần', 'Lớp học phần'],
    ['attendance.manage', 'Quản lý điểm danh', 'Vận hành lớp'],
    ['material.manage', 'Quản lý học liệu', 'Học liệu'],
    ['assignment.manage', 'Quản lý bài tập', 'Bài tập'],
    ['assignment.grade', 'Chấm điểm bài tập', 'Bài tập'],
    ['exam.manage', 'Quản lý đề thi / quiz', 'Thi cử'],
    ['grade.manage', 'Quản lý điểm tổng kết', 'Điểm số'],
    ['grade.publish', 'Công bố điểm', 'Điểm số'],
    ['tuition.manage', 'Quản lý học phí & thanh toán', 'Tài chính'],
    ['announcement.manage', 'Quản lý thông báo', 'Dùng chung'],
  ];
  const permissionIds = await bulkInsert(
    conn, 'permissions', ['code', 'name', 'category'], permDefs,
  );
  console.log(`  ✓ permissions: ${permDefs.length} dòng`);

  // ---- 3. role_permissions -----------------------------------------------
  // Lấy lại role.id theo code vừa insert (TRUNCATE -> id chạy từ 1 theo đúng thứ tự roleRows)
  const roleIdByCode = {};
  roleRows.forEach((r, i) => { roleIdByCode[r[0]] = i + 1; });

  const rolePermRows = [];
  // admin: full quyền
  permissionIds.forEach((pid) => rolePermRows.push([roleIdByCode.admin, pid]));
  // principal: xem/duyệt cấp cao
  ['subject.approve', 'class.approve', 'grade.publish', 'lecturer.evaluate'].forEach((code) => {
    const idx = permDefs.findIndex((p) => p[0] === code);
    rolePermRows.push([roleIdByCode.principal, permissionIds[idx]]);
  });
  // training: quản lý chương trình đào tạo
  ['subject.manage', 'subject.approve', 'class.manage', 'class.approve', 'student.manage', 'student.status.change', 'announcement.manage']
    .forEach((code) => {
      const idx = permDefs.findIndex((p) => p[0] === code);
      rolePermRows.push([roleIdByCode.training, permissionIds[idx]]);
    });
  // hr
  ['lecturer.manage', 'lecturer.evaluate', 'user.manage'].forEach((code) => {
    const idx = permDefs.findIndex((p) => p[0] === code);
    rolePermRows.push([roleIdByCode.hr, permissionIds[idx]]);
  });
  // accountant
  ['tuition.manage'].forEach((code) => {
    const idx = permDefs.findIndex((p) => p[0] === code);
    rolePermRows.push([roleIdByCode.accountant, permissionIds[idx]]);
  });
  // dept_head
  ['subject.manage', 'class.manage', 'class.approve', 'lecturer.evaluate']
    .forEach((code) => {
      const idx = permDefs.findIndex((p) => p[0] === code);
      rolePermRows.push([roleIdByCode.dept_head, permissionIds[idx]]);
    });
  // lecturer
  ['attendance.manage', 'material.manage', 'assignment.manage', 'assignment.grade', 'exam.manage', 'grade.manage']
    .forEach((code) => {
      const idx = permDefs.findIndex((p) => p[0] === code);
      rolePermRows.push([roleIdByCode.lecturer, permissionIds[idx]]);
    });
  await bulkInsertNoId(conn, 'role_permissions', ['role_id', 'permission_id'], rolePermRows);
  console.log(`  ✓ role_permissions: ${rolePermRows.length} dòng`);

  // ---- 4. users -------------------------------------------------------------
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  const userRows = [];       // mảng dữ liệu sẽ insert
  const userMeta = [];       // mảng song song lưu { role, fullName, gender } để dùng lại sau

  function pushUser(username, fullName, role, opts = {}) {
    const email = genEmail(username);
    userRows.push([
      username,
      passwordHash,
      fullName,
      role,
      email,
      `09${randInt(10000000, 99999999)}`,                 // phone
      null,                                                 // avatar_base64
      opts.departmentLabel || null,                         // department_label
      opts.status || 'active',
      0,                                                     // must_change_password
      opts.lastLogin || null,
    ]);
    userMeta.push({ username, fullName, role, gender: opts.gender || 'male' });
  }

  // 4.1 admin (tài khoản đăng nhập demo chính)
  pushUser('admin', 'Quản Trị Viên Hệ Thống', 'admin', { departmentLabel: 'Ban Giám hiệu' });

  // 4.2 hiệu trưởng
  {
    const p = genPerson();
    pushUser('hieutruong', p.fullName, 'principal', { departmentLabel: 'Ban Giám hiệu', gender: p.gender });
  }

  // 4.3 phòng đào tạo
  for (let i = 1; i <= COUNT.TRAINING_STAFF; i++) {
    const p = genPerson();
    const username = genUsername(p.fullName, 'daotao', i);
    pushUser(username, p.fullName, 'training', { departmentLabel: 'Phòng Đào tạo', gender: p.gender });
  }

  // 4.4 phòng nhân sự
  for (let i = 1; i <= COUNT.HR_STAFF; i++) {
    const p = genPerson();
    const username = genUsername(p.fullName, 'nhansu', i);
    pushUser(username, p.fullName, 'hr', { departmentLabel: 'Phòng Nhân sự', gender: p.gender });
  }

  // 4.5 kế toán
  for (let i = 1; i <= COUNT.ACCOUNTANT; i++) {
    const p = genPerson();
    const username = genUsername(p.fullName, 'ketoan', i);
    pushUser(username, p.fullName, 'accountant', { departmentLabel: 'Phòng Kế toán', gender: p.gender });
  }

  // 4.6 trưởng khoa (5 người — khớp số lượng departments sẽ tạo ở PHẦN II)
  const DEPT_NAMES = ['Khoa Công nghệ Thông tin', 'Khoa Kinh tế', 'Khoa Cơ khí', 'Khoa Ngoại ngữ', 'Khoa Quản trị Kinh doanh'];
  for (let i = 0; i < DEPT_NAMES.length; i++) {
    const p = genPerson();
    const username = genUsername(p.fullName, 'truongkhoa', i + 1);
    pushUser(username, p.fullName, 'dept_head', { departmentLabel: DEPT_NAMES[i], gender: p.gender });
  }

  // 4.7 giảng viên (20 người — khớp 10 divisions x 2 sẽ tạo ở PHẦN II)
  const TOTAL_LECTURERS = 20;
  for (let i = 1; i <= TOTAL_LECTURERS; i++) {
    const p = genPerson();
    const username = genUsername(p.fullName, 'gv', i);
    pushUser(username, p.fullName, 'lecturer', { gender: p.gender });
  }

  // 4.8 sinh viên (96 người — khớp 16 cohorts x 6 sẽ tạo ở PHẦN II)
  const TOTAL_STUDENTS = 96;
  for (let i = 1; i <= TOTAL_STUDENTS; i++) {
    const p = genPerson();
    const username = genUsername(p.fullName, 'sv', i);
    pushUser(username, p.fullName, 'student', { gender: p.gender });
  }

  const userCols = ['username', 'password_hash', 'full_name', 'role', 'email', 'phone', 'avatar_base64', 'department_label', 'status', 'must_change_password', 'last_login_at'];
  const userIds = await bulkInsert(conn, 'users', userCols, userRows);
  console.log(`  ✓ users: ${userRows.length} dòng (mật khẩu mặc định: "${DEFAULT_PASSWORD}")`);

  // Gom user id theo từng vai trò để các PHẦN sau dùng lại
  const usersByRole = { admin: [], principal: [], training: [], hr: [], accountant: [], dept_head: [], lecturer: [], student: [] };
  userMeta.forEach((m, i) => {
    usersByRole[m.role].push({ id: userIds[i], fullName: m.fullName, username: m.username, gender: m.gender });
  });

  // ---- 5. system_settings ----------------------------------------------------
  const settingRows = [
    ['site.name', 'UniLMS - Hệ thống Quản lý Học tập Đại học', 'site'],
    ['site.logo_url', '/uploads/logo.png', 'site'],
    ['site.contact_email', 'contact@unilms.edu.vn', 'site'],
    ['email.smtp_host', '', 'email'],
    ['email.smtp_port', '587', 'email'],
    ['email.enabled', '0', 'email'],
    ['sms.provider', '', 'sms'],
    ['sms.enabled', '0', 'sms'],
    ['notification.enabled', '1', 'notification'],
    ['payment.gateway_mode', 'test', 'general'],
  ].map((r) => [...r, usersByRole.admin[0].id]);
  await bulkInsertNoId(conn, 'system_settings', ['setting_key', 'setting_value', 'category', 'updated_by'], settingRows);
  console.log(`  ✓ system_settings: ${settingRows.length} dòng`);

  // ---- 6. system_menus --------------------------------------------------------
  const menuRows = [
    ['Trang chủ', '/dashboard', 'home', null, 1, null, 1],
    ['Sinh viên', '/students', 'users', null, 2, 'admin,training,dept_head', 1],
    ['Giảng viên', '/lecturers', 'user-tie', null, 3, 'admin,hr,dept_head', 1],
    ['Môn học', '/subjects', 'book', null, 4, 'admin,training,dept_head,lecturer', 1],
    ['Lớp học phần', '/class-sections', 'chalkboard', null, 5, null, 1],
    ['Điểm số', '/grades', 'chart-bar', null, 6, null, 1],
    ['Tài chính', '/finance', 'wallet', null, 7, 'admin,accountant,student', 1],
    ['Thông báo', '/announcements', 'bell', null, 8, null, 1],
    ['Cấu hình hệ thống', '/settings', 'cog', null, 9, 'admin', 1],
  ];
  await bulkInsertNoId(conn, 'system_menus', ['label', 'path', 'icon', 'parent_id', 'sort_order', 'visible_roles', 'is_active'], menuRows);
  console.log(`  ✓ system_menus: ${menuRows.length} dòng`);

  // ---- 7. backups ---------------------------------------------------------
  const backupRows = [
    [`unilms_backup_${toDateStr(addDays(new Date(), -30))}.json`, randInt(500000, 5000000), usersByRole.admin[0].id, null],
    [`unilms_backup_${toDateStr(addDays(new Date(), -7))}.json`, randInt(500000, 5000000), usersByRole.admin[0].id, null],
  ];
  await bulkInsertNoId(conn, 'backups', ['file_name', 'size_bytes', 'created_by', 'restored_at'], backupRows);
  console.log(`  ✓ backups: ${backupRows.length} dòng`);

  // ---- 8. activity_logs ------------------------------------------------------
  const actionSamples = ['login', 'create_user', 'approve_subject', 'open_class', 'update_grade', 'logout'];
  const activityRows = [];
  for (let i = 0; i < 40; i++) {
    const u = pick(userIds);
    activityRows.push([
      u, pick(actionSamples), 'user', u,
      'Hành động mẫu được sinh tự động để demo nhật ký hoạt động',
      `192.168.1.${randInt(2, 254)}`,
    ]);
  }
  await bulkInsertNoId(conn, 'activity_logs', ['user_id', 'action', 'entity_type', 'entity_id', 'description', 'ip_address'], activityRows);
  console.log(`  ✓ activity_logs: ${activityRows.length} dòng`);

  return { roleIdByCode, permissionIds, usersByRole, passwordHash };
}

// ============================================================================
//  PHẦN II — CƠ CẤU ĐÀO TẠO & SINH VIÊN
// ============================================================================
async function seedPhanII_CoCauDaoTao(conn, p1) {
  console.log('\n[PHẦN II] Cơ cấu đào tạo & Sinh viên...');
  const { usersByRole } = p1;

  // ---- 1. departments (5 khoa, dean_id = lần lượt 5 user role dept_head) ------
  const DEPTS = [
    ['CNTT', 'Khoa Công nghệ Thông tin'],
    ['KT', 'Khoa Kinh tế'],
    ['CK', 'Khoa Cơ khí'],
    ['NN', 'Khoa Ngoại ngữ'],
    ['QTKD', 'Khoa Quản trị Kinh doanh'],
  ];
  const deptRows = DEPTS.map(([code, name], i) => [code, name, usersByRole.dept_head[i].id]);
  const deptIds = await bulkInsert(conn, 'departments', ['code', 'name', 'dean_id'], deptRows);
  const departments = DEPTS.map(([code, name], i) => ({ id: deptIds[i], code, name }));
  console.log(`  ✓ departments: ${departments.length} dòng`);

  // ---- 2. divisions (2 bộ môn / khoa = 10) ------------------------------------
  const DIVISION_NAMES_BY_DEPT = {
    CNTT: ['Bộ môn Công nghệ Phần mềm', 'Bộ môn Mạng máy tính'],
    KT: ['Bộ môn Kinh tế đối ngoại', 'Bộ môn Tài chính - Ngân hàng'],
    CK: ['Bộ môn Cơ khí Chế tạo', 'Bộ môn Cơ điện tử'],
    NN: ['Bộ môn Tiếng Anh Thương mại', 'Bộ môn Biên - Phiên dịch'],
    QTKD: ['Bộ môn Quản trị Kinh doanh', 'Bộ môn Marketing'],
  };
  // Giảng viên sẽ được phân vào divisions ở PHẦN III; ở đây tạm để head_id = NULL,
  // PHẦN III sẽ UPDATE lại head_id sau khi có lecturer_profiles.
  const divisionRows = [];
  const divisionMetas = [];
  departments.forEach((d) => {
    DIVISION_NAMES_BY_DEPT[d.code].forEach((name, idx) => {
      const code = `${d.code}-D${idx + 1}`;
      divisionRows.push([d.id, code, name, null]);
      divisionMetas.push({ deptCode: d.code, deptId: d.id, code, name });
    });
  });
  const divisionIds = await bulkInsert(conn, 'divisions', ['department_id', 'code', 'name', 'head_id'], divisionRows);
  const divisions = divisionMetas.map((m, i) => ({ ...m, id: divisionIds[i] }));
  console.log(`  ✓ divisions: ${divisions.length} dòng`);

  // ---- 3. majors (8 ngành) -----------------------------------------------------
  const MAJOR_DEFS = [
    ['CNTT', '7480201', 'Công nghệ thông tin', 130],
    ['CNTT', '7480103', 'Kỹ thuật phần mềm', 132],
    ['KT', '7310106', 'Kinh tế đối ngoại', 128],
    ['CK', '7510201', 'Cơ khí chế tạo', 135],
    ['CK', '7520114', 'Cơ điện tử', 136],
    ['NN', '7220201', 'Ngôn ngữ Anh', 125],
    ['QTKD', '7340101', 'Quản trị kinh doanh', 128],
    ['QTKD', '7340115', 'Marketing', 128],
  ];
  const deptIdByCode = Object.fromEntries(departments.map((d) => [d.code, d.id]));
  const majorRows = MAJOR_DEFS.map(([deptCode, code, name, credits]) => [deptIdByCode[deptCode], code, name, credits]);
  const majorIds = await bulkInsert(conn, 'majors', ['department_id', 'code', 'name', 'total_credits'], majorRows);
  const majors = MAJOR_DEFS.map(([deptCode, code, name, credits], i) => ({ id: majorIds[i], deptCode, code, name, credits }));
  console.log(`  ✓ majors: ${majors.length} dòng`);

  // ---- 4. academic_years (3 niên khoá, năm hiện tại = 2024-2025) -------------
  const YEAR_DEFS = [
    ['2023-2024', '2023-09-05', '2024-06-30', 0],
    ['2024-2025', '2024-09-02', '2025-06-30', 1],
    ['2025-2026', '2025-09-01', '2026-06-30', 0],
  ];
  const yearIds = await bulkInsert(conn, 'academic_years', ['name', 'start_date', 'end_date', 'is_current'], YEAR_DEFS);
  const academicYears = YEAR_DEFS.map(([name], i) => ({ id: yearIds[i], name }));
  const currentYear = academicYears[1]; // 2024-2025
  const previousYear = academicYears[0]; // 2023-2024
  console.log(`  ✓ academic_years: ${academicYears.length} dòng (niên khoá hiện tại: ${currentYear.name})`);

  // ---- 5. student_cohorts (mỗi ngành x 2 niên khoá gần nhất = 16 lớp HC) -----
  const cohortRows = [];
  const cohortMetas = [];
  majors.forEach((m) => {
    [previousYear, currentYear].forEach((year) => {
      const yearShort = year.name.split('-')[0];
      const code = `${m.code.slice(-4)}${yearShort}A`;
      const name = `${m.name} - Khoá ${yearShort}`;
      const advisor = pick(usersByRole.lecturer).id; // cố vấn học tập = 1 giảng viên ngẫu nhiên
      cohortRows.push([code, name, m.id, year.id, advisor]);
      cohortMetas.push({ code, name, majorId: m.id, majorDeptCode: m.deptCode, yearId: year.id, yearName: year.name });
    });
  });
  const cohortIds = await bulkInsert(conn, 'student_cohorts', ['code', 'name', 'major_id', 'academic_year_id', 'advisor_id'], cohortRows);
  const cohorts = cohortMetas.map((m, i) => ({ ...m, id: cohortIds[i] }));
  console.log(`  ✓ student_cohorts: ${cohorts.length} dòng`);

  // ---- 6. student_profiles (gán mỗi sinh viên vào 1 cohort) -------------------
  const students = usersByRole.student;
  const profileRows = [];
  const studentCohortMap = []; // song song với students[]
  students.forEach((s, i) => {
    const cohort = cohorts[i % cohorts.length]; // rải đều sinh viên vào các lớp HC
    const yearShort = cohort.yearName.split('-')[0];
    const studentCode = `SV${yearShort}${String(i + 1).padStart(4, '0')}`;
    const birthYear = Number(yearShort) - randInt(18, 19);
    const district = pick(DIA_CHI_QUAN);
    const street = pick(DIA_CHI_DUONG);
    profileRows.push([
      s.id, studentCode, cohort.id,
      `0${randInt(100000000, 999999999)}`,                    // national_id (CCCD giả định)
      `${birthYear}-${String(randInt(1, 12)).padStart(2, '0')}-${String(randInt(1, 28)).padStart(2, '0')}`,
      s.gender,
      `${randInt(1, 200)} ${street}, ${district}, TP. Hồ Chí Minh`,
      'studying',
      `${cohort.yearName.split('-')[0]}-09-${randInt(1, 5).toString().padStart(2, '0')}`,
    ]);
    studentCohortMap.push({ userId: s.id, cohortId: cohort.id, studentCode });
  });
  await bulkInsertNoId(
    conn, 'student_profiles',
    ['user_id', 'student_code', 'cohort_id', 'national_id', 'birth_date', 'gender', 'address', 'enrollment_status', 'admitted_at'],
    profileRows,
  );
  console.log(`  ✓ student_profiles: ${profileRows.length} dòng`);

  // ---- 7. student_status_history (vài SV mẫu có lịch sử bảo lưu/chuyển lớp) ---
  const statusHistoryRows = [];
  const sampleForHistory = pickMany(studentCohortMap, 6);
  sampleForHistory.forEach((s, i) => {
    const changer = pick(usersByRole.training).id;
    if (i < 3) {
      statusHistoryRows.push([s.userId, 'defer', 'studying', 'deferred', 'Sinh viên xin bảo lưu vì lý do cá nhân', changer]);
    } else {
      statusHistoryRows.push([s.userId, 'transfer_cohort', 'CNTT2023A', 'CNTT2024A', 'Chuyển lớp hành chính theo nguyện vọng', changer]);
    }
  });
  await bulkInsertNoId(
    conn, 'student_status_history',
    ['student_id', 'change_type', 'from_value', 'to_value', 'reason', 'changed_by'],
    statusHistoryRows,
  );
  console.log(`  ✓ student_status_history: ${statusHistoryRows.length} dòng`);

  return { departments, divisions, majors, academicYears, currentYear, previousYear, cohorts, studentCohortMap };
}

// ============================================================================
//  PHẦN III — GIẢNG VIÊN
// ============================================================================
async function seedPhanIII_GiangVien(conn, p1, p2) {
  console.log('\n[PHẦN III] Giảng viên...');
  const { usersByRole } = p1;
  const { divisions } = p2;
  const lecturers = usersByRole.lecturer; // 20 người

  // ---- 1. lecturer_profiles (rải đều giảng viên vào 10 divisions, mỗi div 2) --
  const TITLES = ['ThS', 'TS', 'PGS.TS', 'ThS'];
  const profileRows = [];
  const lecturerDivisionMap = []; // song song với lecturers[]
  lecturers.forEach((l, i) => {
    const division = divisions[i % divisions.length];
    const lecturerCode = `GV${String(i + 1).padStart(4, '0')}`;
    const hiredYear = 2024 - randInt(1, 12);
    profileRows.push([
      l.id, lecturerCode, division.id, pick(TITLES),
      `${hiredYear}-${String(randInt(1, 12)).padStart(2, '0')}-01`,
    ]);
    lecturerDivisionMap.push({ userId: l.id, fullName: l.fullName, divisionId: division.id, deptId: division.deptId, lecturerCode });
  });
  await bulkInsertNoId(conn, 'lecturer_profiles', ['user_id', 'lecturer_code', 'division_id', 'academic_title', 'hired_at'], profileRows);
  console.log(`  ✓ lecturer_profiles: ${profileRows.length} dòng`);

  // Cập nhật lại divisions.head_id = giảng viên đầu tiên của mỗi bộ môn (trưởng bộ môn)
  for (const division of divisions) {
    const headOfDivision = lecturerDivisionMap.find((l) => l.divisionId === division.id);
    if (headOfDivision) {
      await conn.query('UPDATE divisions SET head_id = ? WHERE id = ?', [headOfDivision.userId, division.id]);
    }
  }
  console.log('  ✓ divisions.head_id: đã cập nhật trưởng bộ môn');

  // ---- 2. lecturer_degrees (bằng cấp) ------------------------------------------
  const SCHOOLS = ['Đại học Bách Khoa TP.HCM', 'Đại học Khoa học Tự nhiên TP.HCM', 'Đại học Kinh tế TP.HCM', 'Đại học Sư phạm Kỹ thuật TP.HCM', 'Đại học Cần Thơ'];
  const degreeRows = [];
  lecturerDivisionMap.forEach((l) => {
    degreeRows.push([l.userId, 'Thạc sĩ', 'Công nghệ thông tin', pick(SCHOOLS), randInt(2008, 2018), null]);
  });
  await bulkInsertNoId(conn, 'lecturer_degrees', ['lecturer_id', 'degree_name', 'major', 'school', 'graduated_year', 'file_path'], degreeRows);
  console.log(`  ✓ lecturer_degrees: ${degreeRows.length} dòng`);

  // ---- 3. lecturer_certificates -------------------------------------------------
  const CERTS = ['Chứng chỉ Nghiệp vụ Sư phạm', 'AWS Certified Solutions Architect', 'IELTS 7.5', 'Chứng chỉ Quản lý dự án PMP', 'Oracle Certified Professional'];
  const certRows = [];
  pickMany(lecturerDivisionMap, 12).forEach((l) => {
    certRows.push([l.userId, pick(CERTS), 'Tổ chức cấp chứng chỉ quốc tế', `2022-0${randInt(1, 9)}-01`, `2027-0${randInt(1, 9)}-01`, null]);
  });
  await bulkInsertNoId(conn, 'lecturer_certificates', ['lecturer_id', 'cert_name', 'issued_by', 'issued_date', 'expires_date', 'file_path'], certRows);
  console.log(`  ✓ lecturer_certificates: ${certRows.length} dòng`);

  // ---- 4. lecturer_contracts -----------------------------------------------------
  const contractRows = lecturerDivisionMap.map((l, i) => [
    l.userId, `HD-${2024}-${String(i + 1).padStart(3, '0')}`, chance(80) ? 'official' : 'part_time',
    '2024-09-01', null, randInt(12, 30) * 1000000, null, 'active',
  ]);
  await bulkInsertNoId(conn, 'lecturer_contracts', ['lecturer_id', 'contract_no', 'contract_type', 'start_date', 'end_date', 'salary', 'file_path', 'status'], contractRows);
  console.log(`  ✓ lecturer_contracts: ${contractRows.length} dòng`);

  // ---- 5. lecturer_work_history ----------------------------------------------
  const workHistoryRows = [];
  pickMany(lecturerDivisionMap, 10).forEach((l) => {
    workHistoryRows.push([l.userId, pick(CONG_TY_THUC_TAP), 'Kỹ sư phần mềm', '2015-01-01', '2020-08-31', 'Công tác trước khi chuyển sang giảng dạy']);
  });
  await bulkInsertNoId(conn, 'lecturer_work_history', ['lecturer_id', 'organization', 'position', 'start_date', 'end_date', 'note'], workHistoryRows);
  console.log(`  ✓ lecturer_work_history: ${workHistoryRows.length} dòng`);

  // ---- 6. staff_attendance (chấm công 10 ngày gần nhất cho GV + nhân viên) ---
  const staffForAttendance = [...lecturers, ...usersByRole.training, ...usersByRole.hr, ...usersByRole.accountant];
  const attendanceRows = [];
  for (let d = 1; d <= 10; d++) {
    const day = toDateStr(addDays(new Date(), -d));
    staffForAttendance.forEach((u) => {
      const status = chance(92) ? 'present' : pick(['absent', 'leave']);
      attendanceRows.push([
        u.id, day,
        status === 'present' ? '07:30:00' : null,
        status === 'present' ? '17:00:00' : null,
        status, status === 'present' ? null : 'Nghỉ có phép',
      ]);
    });
  }
  await bulkInsertNoId(conn, 'staff_attendance', ['user_id', 'work_date', 'check_in', 'check_out', 'status', 'note'], attendanceRows);
  console.log(`  ✓ staff_attendance: ${attendanceRows.length} dòng`);

  // ---- 7. lecturer_evaluations ---------------------------------------------------
  const evalRows = lecturerDivisionMap.map((l) => [
    l.userId, 'HK1-2024-2025', randFloat(7.5, 9.8, 1),
    'Giảng dạy nhiệt tình, sinh viên phản hồi tích cực.',
    usersByRole.dept_head.length ? pick(usersByRole.dept_head).id : null,
  ]);
  await bulkInsertNoId(conn, 'lecturer_evaluations', ['lecturer_id', 'semester', 'score', 'comment', 'evaluated_by'], evalRows);
  console.log(`  ✓ lecturer_evaluations: ${evalRows.length} dòng`);

  // ---- 8. lecturer_rewards_discipline --------------------------------------------
  const rewardRows = [];
  pickMany(lecturerDivisionMap, 5).forEach((l) => {
    rewardRows.push([l.userId, 'reward', 'Giảng viên giảng dạy xuất sắc', 'Khen thưởng theo học kỳ vì kết quả đánh giá cao', '2024-12-20', pick(usersByRole.hr).id]);
  });
  pickMany(lecturerDivisionMap, 2).forEach((l) => {
    rewardRows.push([l.userId, 'discipline', 'Nhắc nhở trễ deadline nhập điểm', 'Chậm nộp điểm tổng kết quá thời hạn quy định', '2024-11-10', pick(usersByRole.hr).id]);
  });
  await bulkInsertNoId(conn, 'lecturer_rewards_discipline', ['lecturer_id', 'kind', 'title', 'description', 'decided_at', 'decided_by'], rewardRows);
  console.log(`  ✓ lecturer_rewards_discipline: ${rewardRows.length} dòng`);

  return { lecturerDivisionMap };
}

// ============================================================================
//  PHẦN IV + V — CHƯƠNG TRÌNH ĐÀO TẠO (curricula/syllabi) & HỌC PHẦN/MÔN HỌC
// ============================================================================
async function seedPhanIV_V_ChuongTrinhMonHoc(conn, p1, p2) {
  console.log('\n[PHẦN IV+V] Chương trình đào tạo & Học phần...');
  const { usersByRole } = p1;
  const { departments, majors, currentYear } = p2;

  // ---- 1. subject_groups -------------------------------------------------------
  const GROUP_DEFS = [
    ['Đại cương', 'Các môn học chung, bắt buộc cho mọi ngành'],
    ['Cơ sở ngành', 'Kiến thức nền tảng của ngành'],
    ['Chuyên ngành', 'Kiến thức chuyên sâu của ngành'],
    ['Tự chọn', 'Môn học tự chọn theo định hướng'],
  ];
  const groupIds = await bulkInsert(conn, 'subject_groups', ['name', 'description'], GROUP_DEFS);
  const groups = GROUP_DEFS.map(([name], i) => ({ id: groupIds[i], name }));
  console.log(`  ✓ subject_groups: ${groups.length} dòng`);

  // ---- 2. subjects (24 môn, rải đều theo khoa) -----------------------------------
  const SUBJECT_NAME_POOL = {
    CNTT: ['Lập trình C căn bản', 'Cấu trúc dữ liệu & Giải thuật', 'Cơ sở dữ liệu', 'Lập trình hướng đối tượng (Java)', 'Phát triển ứng dụng Web', 'Mạng máy tính', 'Trí tuệ nhân tạo', 'An toàn thông tin'],
    KT: ['Kinh tế vi mô', 'Kinh tế vĩ mô', 'Tài chính - Tiền tệ', 'Thanh toán quốc tế'],
    CK: ['Vẽ kỹ thuật cơ khí', 'Cơ học kỹ thuật', 'Công nghệ CAD/CAM', 'Tự động hoá sản xuất'],
    NN: ['Tiếng Anh giao tiếp', 'Biên dịch Anh - Việt', 'Tiếng Anh thương mại', 'Văn hoá Anh - Mỹ'],
    QTKD: ['Quản trị học', 'Marketing căn bản', 'Quản trị nhân sự', 'Hành vi tổ chức'],
  };
  const STATUS_POOL = ['approved', 'approved', 'approved', 'pending_principal', 'pending_training', 'draft'];

  const subjectRows = [];
  const subjectMetas = [];
  let subjCounter = 1;
  departments.forEach((dept) => {
    const names = SUBJECT_NAME_POOL[dept.code] || [];
    names.forEach((name, idx) => {
      const code = `${dept.code}${String(subjCounter).padStart(3, '0')}`;
      const credits = pick([2, 3, 3, 4]);
      const group = groups[idx % groups.length];
      const status = idx < 2 ? 'approved' : pick(STATUS_POOL); // 2 môn đầu mỗi khoa luôn approved để chắc chắn có lớp học phần
      const creator = pick(usersByRole.dept_head).id;
      subjectRows.push([
        code, name, credits, dept.id, group.id,
        `Học phần ${name} thuộc chương trình đào tạo ${dept.name}.`,
        status, creator, creator, status === 'rejected' ? 'Nội dung trùng lặp với môn khác' : null, 1,
      ]);
      subjectMetas.push({ code, name, credits, deptId: dept.id, deptCode: dept.code, groupId: group.id, status });
      subjCounter++;
    });
  });
  const subjectIds = await bulkInsert(
    conn, 'subjects',
    ['code', 'name', 'credits', 'department_id', 'group_id', 'description', 'status', 'created_by', 'proposed_by', 'reject_reason', 'is_active'],
    subjectRows,
  );
  const subjects = subjectMetas.map((m, i) => ({ ...m, id: subjectIds[i] }));
  console.log(`  ✓ subjects: ${subjects.length} dòng`);

  // ---- 3. subject_prerequisites (môn 2 trong mỗi khoa yêu cầu học trước môn 1) --
  const prereqRows = [];
  departments.forEach((dept) => {
    const deptSubjects = subjects.filter((s) => s.deptId === dept.id);
    for (let i = 1; i < deptSubjects.length; i++) {
      prereqRows.push([deptSubjects[i].id, deptSubjects[i - 1].id]);
    }
  });
  await bulkInsertNoId(conn, 'subject_prerequisites', ['subject_id', 'prerequisite_id'], prereqRows);
  console.log(`  ✓ subject_prerequisites: ${prereqRows.length} dòng`);

  // ---- 4. clos (2-3 CLO / môn) ----------------------------------------------------
  const cloRows = [];
  const cloMetas = [];
  subjects.forEach((s) => {
    const n = randInt(2, 3);
    for (let i = 1; i <= n; i++) {
      cloRows.push([s.id, `CLO${i}`, `Sinh viên có khả năng vận dụng kiến thức học phần "${s.name}" vào tình huống thực tế (chuẩn đầu ra ${i}).`]);
      cloMetas.push({ subjectId: s.id, deptId: s.deptId });
    }
  });
  const cloIds = await bulkInsert(conn, 'clos', ['subject_id', 'code', 'description'], cloRows);
  const clos = cloMetas.map((m, i) => ({ ...m, id: cloIds[i] }));
  console.log(`  ✓ clos: ${clos.length} dòng`);

  // ---- 5. plos (4 PLO / ngành) -------------------------------------------------
  const ploRows = [];
  const ploMetas = [];
  majors.forEach((maj) => {
    for (let i = 1; i <= 4; i++) {
      ploRows.push([maj.id, `PLO${i}`, `Chuẩn đầu ra chương trình đào tạo ${maj.name} - tiêu chí ${i}.`]);
      ploMetas.push({ majorId: maj.id, deptCode: maj.deptCode });
    }
  });
  const ploIds = await bulkInsert(conn, 'plos', ['major_id', 'code', 'description'], ploRows);
  const plos = ploMetas.map((m, i) => ({ ...m, id: ploIds[i] }));
  console.log(`  ✓ plos: ${plos.length} dòng`);

  // ---- 6. clo_plo_mapping (mỗi CLO map tới 1-2 PLO cùng khoa) -------------------
  const cpmRows2 = [];
  clos.forEach((clo) => {
    const subject = subjects.find((s) => s.id === clo.subjectId);
    const candidatePlos = plos.filter((p) => p.deptCode === subject.deptCode);
    if (candidatePlos.length === 0) return;
    pickMany(candidatePlos, randInt(1, 2)).forEach((plo) => cpmRows2.push([clo.id, plo.id]));
  });
  await bulkInsertNoId(conn, 'clo_plo_mapping', ['clo_id', 'plo_id'], cpmRows2);
  console.log(`  ✓ clo_plo_mapping: ${cpmRows2.length} dòng`);

  // ---- 7. curricula (1 chương trình đào tạo / ngành, áp dụng niên khoá hiện tại) -
  const curriculumRows = majors.map((m) => [m.id, `CTĐT ${m.name} - Khoá ${currentYear.name}`, currentYear.id, m.credits, 'active']);
  const curriculumIds = await bulkInsert(conn, 'curricula', ['major_id', 'name', 'academic_year_id', 'total_credits', 'status'], curriculumRows);
  const curricula = majors.map((m, i) => ({ id: curriculumIds[i], majorId: m.id, deptCode: m.deptCode }));
  console.log(`  ✓ curricula: ${curricula.length} dòng`);

  // ---- 8. curriculum_subjects (gán các môn cùng khoa vào CTĐT của ngành) ---------
  const csRows = [];
  curricula.forEach((cur) => {
    const deptSubjects = subjects.filter((s) => s.deptCode === cur.deptCode);
    deptSubjects.forEach((s, idx) => {
      csRows.push([cur.id, s.id, Math.min(idx + 1, 8), 1]);
    });
  });
  await bulkInsertNoId(conn, 'curriculum_subjects', ['curriculum_id', 'subject_id', 'semester_order', 'is_required'], csRows);
  console.log(`  ✓ curriculum_subjects: ${csRows.length} dòng`);

  // ---- 9. syllabi (1 đề cương / môn, đa số đã approved) --------------------------
  const syllabusRows = subjects.map((s) => {
    const submitter = pick(usersByRole.lecturer).id;
    const approved = s.status === 'approved';
    return [
      s.id,
      `## Đề cương học phần ${s.name}\n\n- Số tín chỉ: ${s.credits}\n- Mục tiêu: cung cấp kiến thức nền tảng và kỹ năng thực hành.\n- Đánh giá: quá trình 30% - giữa kỳ 30% - cuối kỳ 40%.`,
      null,
      approved ? 'approved' : 'pending',
      submitter,
      approved ? pick(usersByRole.dept_head).id : null,
      approved ? toDateTimeStr(addDays(new Date(), -randInt(10, 60))) : null,
      null,
    ];
  });
  await bulkInsertNoId(
    conn, 'syllabi',
    ['subject_id', 'content', 'file_path', 'status', 'submitted_by', 'approved_by', 'approved_at', 'reject_reason'],
    syllabusRows,
  );
  console.log(`  ✓ syllabi: ${syllabusRows.length} dòng`);

  // ---- 10. class_sections (1-2 lớp / môn đã approved) ----------------------------
  const approvedSubjects = subjects.filter((s) => s.status === 'approved');
  const classSectionRows = [];
  const classSectionMetas = [];
  const DAYS_SLOTS = ['Thứ 2 & 4 | 07:30-09:30', 'Thứ 3 & 5 | 09:45-11:45', 'Thứ 2 & 4 | 13:00-15:00', 'Thứ 6 | 07:30-11:30', 'Thứ 7 | 13:00-17:00'];
  const ROOMS = ['A101', 'A102', 'B201', 'B202', 'C301', 'Lab1', 'Lab2'];
  approvedSubjects.forEach((s) => {
    const numSections = randInt(COUNT.CLASS_SECTIONS_PER_SUBJECT_MIN, COUNT.CLASS_SECTIONS_PER_SUBJECT_MAX);
    for (let n = 1; n <= numSections; n++) {
      const lecturer = pick(usersByRole.lecturer);
      const deptHead = pick(usersByRole.dept_head);
      classSectionRows.push([
        s.id, `${s.name} - Nhóm ${String(n).padStart(2, '0')}`, randInt(35, 50),
        pick(DAYS_SLOTS), pick(ROOMS), 'HK1-2024-2025',
        '2024-09-09', '2024-12-27',
        pick(['open', 'open', 'in_progress', 'full']),
        deptHead.id, lecturer.id,
        chance(40) ? 'https://meet.google.com/demo-link' : null,
        0.3, 0.3, 0.4,
      ]);
      classSectionMetas.push({ subjectId: s.id, subjectName: s.name, deptCode: s.deptCode, lecturerId: lecturer.id });
    }
  });
  const classSectionCols = ['subject_id', 'name', 'capacity', 'schedule_text', 'room', 'semester', 'start_date', 'end_date', 'status', 'dept_head_id', 'lecturer_id', 'meeting_link', 'process_weight', 'midterm_weight', 'final_weight'];
  const classSectionIds = await bulkInsert(conn, 'class_sections', classSectionCols, classSectionRows);
  const classSections = classSectionMetas.map((m, i) => ({ ...m, id: classSectionIds[i] }));
  console.log(`  ✓ class_sections: ${classSections.length} dòng`);

  return { groups, subjects, clos, plos, curricula, classSections };
}

// ============================================================================
//  PHẦN VI — ĐĂNG KÝ MÔN HỌC (enrollments, internships, capstone_projects)
// ============================================================================
async function seedPhanVI_DangKy(conn, p1, p2, p4_5) {
  console.log('\n[PHẦN VI] Đăng ký môn học...');
  const { usersByRole } = p1;
  const { classSections } = p4_5;
  const students = usersByRole.student;

  // ---- 1. enrollments (mỗi SV đăng ký 3-5 lớp học phần ngẫu nhiên) --------------
  const enrollmentRows = [];
  const enrollmentMetas = []; // dùng lại ở các PHẦN sau (điểm danh, bài tập, điểm số...)
  students.forEach((s) => {
    const n = randInt(3, 5);
    const chosen = pickMany(classSections, n);
    chosen.forEach((cs) => {
      const enrollType = chance(8) ? pick(['retake_improve', 'retake_fail']) : 'normal';
      const status = chance(95) ? 'enrolled' : 'cancelled';
      enrollmentRows.push([s.id, cs.id, enrollType, status, toDateTimeStr(addDays(new Date('2024-08-20'), randInt(0, 14)))]);
      if (status === 'enrolled') enrollmentMetas.push({ studentId: s.id, classSectionId: cs.id, subjectId: cs.subjectId });
    });
  });
  await bulkInsertNoId(conn, 'enrollments', ['student_id', 'class_section_id', 'enroll_type', 'status', 'enrolled_at'], enrollmentRows);
  console.log(`  ✓ enrollments: ${enrollmentRows.length} dòng (${enrollmentMetas.length} đang học)`);

  // ---- 2. internships (15 SV đăng ký thực tập) -----------------------------------
  const internRows = pickMany(students, 15).map((s) => {
    const status = pick(['registered', 'in_progress', 'completed']);
    return [
      s.id, pick(CONG_TY_THUC_TAP), genPerson().fullName, '2025-01-06',
      status === 'completed' ? '2025-04-30' : null, status,
      status === 'completed' ? '/uploads/reports/baocao-thuctap.pdf' : null,
      status === 'completed' ? randFloat(6, 10, 1) : null,
    ];
  });
  await bulkInsertNoId(conn, 'internships', ['student_id', 'company_name', 'mentor_name', 'start_date', 'end_date', 'status', 'report_file', 'score'], internRows);
  console.log(`  ✓ internships: ${internRows.length} dòng`);

  // ---- 3. capstone_projects (10 SV đăng ký đồ án tốt nghiệp) ---------------------
  const TOPIC_POOL = [
    'Xây dựng hệ thống quản lý học tập trực tuyến',
    'Ứng dụng học máy trong dự đoán điểm sinh viên',
    'Hệ thống thương mại điện tử cho doanh nghiệp vừa và nhỏ',
    'Ứng dụng di động quản lý chi tiêu cá nhân',
    'Hệ thống điểm danh bằng nhận diện khuôn mặt',
  ];
  const capstoneRows = pickMany(students, 10).map((s) => {
    const status = pick(['registered', 'in_progress', 'submitted', 'passed']);
    return [
      s.id, pick(TOPIC_POOL), pick(usersByRole.lecturer).id, status,
      status === 'passed' ? randFloat(7, 9.5, 1) : null,
      status === 'submitted' || status === 'passed' ? '/uploads/capstone/baocao.pdf' : null,
    ];
  });
  await bulkInsertNoId(conn, 'capstone_projects', ['student_id', 'title', 'supervisor_id', 'status', 'score', 'file_path'], capstoneRows);
  console.log(`  ✓ capstone_projects: ${capstoneRows.length} dòng`);

  return { enrollmentMetas };
}

// ============================================================================
//  PHẦN VII — VẬN HÀNH LỚP HỌC PHẦN (điểm danh, ghi chú, diễn đàn, nhóm học tập)
// ============================================================================
async function seedPhanVII_VanHanhLop(conn, p1, p2, p3, p4_5) {
  console.log('\n[PHẦN VII] Vận hành lớp học phần...');
  const { classSections } = p4_5;

  // Lấy lại danh sách "lớp -> SV đang học" trực tiếp từ DB cho chắc chắn khớp dữ liệu
  const [enrollRows] = await conn.query(
    "SELECT student_id, class_section_id FROM enrollments WHERE status = 'enrolled'",
  );
  const studentsByClass = {};
  enrollRows.forEach((r) => {
    if (!studentsByClass[r.class_section_id]) studentsByClass[r.class_section_id] = [];
    studentsByClass[r.class_section_id].push(r.student_id);
  });

  // ---- 1. attendance_sessions (3 buổi điểm danh / lớp) ---------------------------
  const sessionRows = [];
  const sessionMetas = [];
  classSections.forEach((cs) => {
    for (let w = 1; w <= 3; w++) {
      const method = pick(['manual', 'qr', 'qr', 'gps']);
      sessionRows.push([
        cs.id, toDateStr(addDays(new Date('2024-09-09'), w * 7)),
        method,
        method === 'qr' ? `qr_${cs.id}_${w}_${randInt(100000, 999999)}` : null,
        method === 'qr' ? toDateTimeStr(addDays(new Date('2024-09-09'), w * 7)) : null,
        method === 'gps' ? randFloat(10.76, 10.8, 6) : null,
        method === 'gps' ? randFloat(106.65, 106.7, 6) : null,
        method === 'gps' ? 100 : null,
        cs.lecturerId,
      ]);
      sessionMetas.push({ classSectionId: cs.id, week: w });
    }
  });
  const sessionCols = ['class_section_id', 'session_date', 'method', 'qr_token', 'qr_expires_at', 'gps_lat', 'gps_lng', 'gps_radius_m', 'created_by'];
  const sessionIds = await bulkInsert(conn, 'attendance_sessions', sessionCols, sessionRows);
  const sessions = sessionMetas.map((m, i) => ({ ...m, id: sessionIds[i] }));
  console.log(`  ✓ attendance_sessions: ${sessions.length} dòng`);

  // ---- 2. attendance_records (mỗi SV trong lớp có 1 bản ghi / buổi) -------------
  const recordRows = [];
  sessions.forEach((sess) => {
    const studentIds = studentsByClass[sess.classSectionId] || [];
    studentIds.forEach((sid) => {
      const status = chance(85) ? 'present' : pick(['late', 'absent', 'excused']);
      recordRows.push([
        sess.id, sid, status,
        status !== 'absent' ? toDateTimeStr(new Date()) : null,
        null, null, null,
        status === 'excused' ? 'Có giấy xin phép' : null,
      ]);
    });
  });
  await bulkInsertNoId(
    conn, 'attendance_records',
    ['session_id', 'student_id', 'status', 'checked_in_at', 'student_lat', 'student_lng', 'distance_m', 'note'],
    recordRows,
  );
  console.log(`  ✓ attendance_records: ${recordRows.length} dòng`);

  // ---- 3. class_notes (ghi chú riêng tư của GV, 1-2 / lớp) -----------------------
  const noteRows = [];
  classSections.forEach((cs) => {
    const n = randInt(1, 2);
    for (let i = 0; i < n; i++) {
      noteRows.push([cs.id, cs.lecturerId, `Ghi chú buổi học: lớp tiếp thu tốt, cần ôn lại phần ${i + 1} trước khi thi giữa kỳ.`]);
    }
  });
  await bulkInsertNoId(conn, 'class_notes', ['class_section_id', 'lecturer_id', 'content'], noteRows);
  console.log(`  ✓ class_notes: ${noteRows.length} dòng`);

  // ---- 4. forum_threads + forum_posts (diễn đàn lớp học) -------------------------
  const threadRows = [];
  const threadMetas = [];
  const THREAD_TITLES = ['Hỏi về deadline bài tập', 'Thảo luận nội dung buổi học hôm nay', 'Tài liệu ôn tập giữa kỳ', 'Góp ý cải thiện môn học'];
  classSections.forEach((cs) => {
    const studentIds = studentsByClass[cs.id] || [];
    const creator = studentIds.length ? pick(studentIds) : cs.lecturerId;
    threadRows.push([cs.id, pick(THREAD_TITLES), creator, chance(20) ? 1 : 0]);
    threadMetas.push({ classSectionId: cs.id, studentIds });
  });
  const threadIds = await bulkInsert(conn, 'forum_threads', ['class_section_id', 'title', 'created_by', 'is_pinned'], threadRows);
  const threads = threadMetas.map((m, i) => ({ ...m, id: threadIds[i] }));
  console.log(`  ✓ forum_threads: ${threads.length} dòng`);

  const postRows = [];
  const POST_CONTENTS = [
    'Em chào thầy/cô, em xin hỏi thêm về nội dung này ạ.',
    'Mình nghĩ phần này khá quan trọng, mọi người chú ý ôn kỹ nhé.',
    'Cảm ơn thầy/cô đã giải đáp, em đã hiểu rồi ạ.',
    'Bạn nào có tài liệu phần này cho mình xin với!',
  ];
  threads.forEach((t) => {
    const cs = classSections.find((c) => c.id === t.classSectionId);
    const candidates = [...t.studentIds, cs.lecturerId];
    const n = randInt(2, 4);
    pickMany(candidates, Math.min(n, candidates.length)).forEach((uid) => {
      postRows.push([t.id, uid, pick(POST_CONTENTS)]);
    });
  });
  await bulkInsertNoId(conn, 'forum_posts', ['thread_id', 'user_id', 'content'], postRows);
  console.log(`  ✓ forum_posts: ${postRows.length} dòng`);

  // ---- 5. study_groups + study_group_members (nhóm học tập, ~50% lớp có nhóm) ---
  const groupRows = [];
  const groupMetas = [];
  classSections.forEach((cs) => {
    if (!chance(50)) return;
    const studentIds = studentsByClass[cs.id] || [];
    if (studentIds.length === 0) return;
    const creator = pick(studentIds);
    groupRows.push([cs.id, `Nhóm học tập ${cs.subjectName.slice(0, 20)}`, creator]);
    groupMetas.push({ classSectionId: cs.id, studentIds, creator });
  });
  const sgIds = await bulkInsert(conn, 'study_groups', ['class_section_id', 'name', 'created_by'], groupRows);
  const studyGroups = groupMetas.map((m, i) => ({ ...m, id: sgIds[i] }));
  console.log(`  ✓ study_groups: ${studyGroups.length} dòng`);

  const memberRows = [];
  studyGroups.forEach((g) => {
    const members = pickMany(g.studentIds, Math.min(randInt(3, 6), g.studentIds.length));
    if (!members.includes(g.creator)) members.push(g.creator);
    members.forEach((sid) => memberRows.push([g.id, sid]));
  });
  await bulkInsertNoId(conn, 'study_group_members', ['study_group_id', 'student_id'], memberRows);
  console.log(`  ✓ study_group_members: ${memberRows.length} dòng`);

  return { studentsByClass };
}

// ============================================================================
//  PHẦN VIII — HỌC LIỆU (lessons, materials)
// ============================================================================
async function seedPhanVIII_HocLieu(conn, p1, p4_5) {
  console.log('\n[PHẦN VIII] Học liệu...');
  const { usersByRole } = p1;
  const { classSections } = p4_5;

  // ---- 1. lessons (bài giảng markdown, 3-5 buổi / lớp) ---------------------------
  const lessonRows = [];
  classSections.forEach((cs) => {
    const n = randInt(3, 5);
    for (let i = 1; i <= n; i++) {
      lessonRows.push([
        cs.id, `Buổi ${i}: ${cs.subjectName} - Phần ${i}`,
        `## Nội dung buổi ${i}\n\n- Ôn lại kiến thức buổi trước\n- Lý thuyết trọng tâm phần ${i}\n- Bài tập thực hành áp dụng\n\n> Ghi chú: tài liệu tham khảo thêm xem mục Học liệu.`,
        null, i,
      ]);
    }
  });
  await bulkInsertNoId(conn, 'lessons', ['class_section_id', 'title', 'content', 'file_url', 'sort_order'], lessonRows);
  console.log(`  ✓ lessons: ${lessonRows.length} dòng`);

  // ---- 2. materials (2-4 tài liệu / lớp + vài tài liệu thư viện chung) -----------
  const FILE_TYPES = ['pdf', 'slide', 'video', 'ebook'];
  const materialRows = [];
  classSections.forEach((cs) => {
    const n = randInt(2, 4);
    for (let i = 1; i <= n; i++) {
      const type = pick(FILE_TYPES);
      materialRows.push([
        cs.id, `Tài liệu ${i} - ${cs.subjectName}`, type,
        `/uploads/materials/${type}_${cs.id}_${i}.${type === 'video' ? 'mp4' : type === 'slide' ? 'pptx' : 'pdf'}`,
        randInt(200000, 50000000), 'Bài giảng', cs.lecturerId, 1, null, null,
        randInt(0, 200), randInt(0, 500), 'active',
      ]);
    }
  });
  // Tài liệu thư viện chung (class_section_id = NULL, #117)
  const COMMON_DOCS = ['Sổ tay sinh viên', 'Quy chế đào tạo theo tín chỉ', 'Hướng dẫn sử dụng UniLMS', 'Biểu mẫu đăng ký học lại'];
  COMMON_DOCS.forEach((title) => {
    materialRows.push([
      null, title, 'pdf', `/uploads/materials/common_${removeVietnameseTones(title).replace(/\s+/g, '_').toLowerCase()}.pdf`,
      randInt(100000, 2000000), 'Tài liệu chung', pick(usersByRole.training).id, 1, null, null,
      randInt(50, 1000), randInt(100, 3000), 'active',
    ]);
  });
  const materialCols = ['class_section_id', 'title', 'file_type', 'file_path', 'file_size_bytes', 'category', 'uploaded_by', 'is_shared', 'share_token', 'max_downloads', 'download_count', 'view_count', 'status'];
  await bulkInsertNoId(conn, 'materials', materialCols, materialRows);
  console.log(`  ✓ materials: ${materialRows.length} dòng`);
}

// ============================================================================
//  PHẦN IX — BÀI TẬP (assignments, submissions, rubrics)
// ============================================================================
async function seedPhanIX_BaiTap(conn, p1, p2, p4_5, p6) {
  console.log('\n[PHẦN IX] Bài tập...');
  const { usersByRole } = p1;
  const { classSections } = p4_5;

  const [enrollRows] = await conn.query("SELECT student_id, class_section_id FROM enrollments WHERE status = 'enrolled'");
  const studentsByClass = {};
  enrollRows.forEach((r) => {
    if (!studentsByClass[r.class_section_id]) studentsByClass[r.class_section_id] = [];
    studentsByClass[r.class_section_id].push(r.student_id);
  });

  // ---- 1. assignments (1-2 bài tập / lớp) ----------------------------------------
  const assignmentRows = [];
  const assignmentMetas = [];
  classSections.forEach((cs) => {
    const n = randInt(1, 2);
    for (let i = 1; i <= n; i++) {
      const dueAt = toDateTimeStr(addDays(new Date('2024-10-01'), i * 14));
      assignmentRows.push([
        cs.id, `Bài tập ${i} - ${cs.subjectName}`,
        'Hoàn thành các yêu cầu trong file đính kèm và nộp đúng hạn.',
        `/uploads/assignments/de_${cs.id}_${i}.pdf`, dueAt, 10, i === 2 ? 1 : 0, 'open', cs.lecturerId,
      ]);
      assignmentMetas.push({ classSectionId: cs.id, allowLate: i === 2 });
    }
  });
  const assignmentCols = ['class_section_id', 'title', 'description', 'attachment_path', 'due_at', 'max_score', 'allow_late', 'status', 'created_by'];
  const assignmentIds = await bulkInsert(conn, 'assignments', assignmentCols, assignmentRows);
  const assignments = assignmentMetas.map((m, i) => ({ ...m, id: assignmentIds[i] }));
  console.log(`  ✓ assignments: ${assignments.length} dòng`);

  // ---- 2. assignment_submissions (đa số SV nộp bài, vài bạn nộp trễ/không nộp) --
  const submissionRows = [];
  const submissionMetas = [];
  assignments.forEach((a) => {
    const studentIds = studentsByClass[a.classSectionId] || [];
    studentIds.forEach((sid) => {
      if (!chance(85)) return; // ~15% sinh viên không nộp bài (demo dữ liệu thật)
      const isLate = chance(10);
      const graded = chance(80);
      const score = graded ? randFloat(5, 10, 1) : null;
      submissionRows.push([
        a.id, sid, 'Đây là nội dung bài làm được sinh viên nộp (dữ liệu mẫu).',
        `/uploads/submissions/${a.id}_${sid}.pdf`,
        toDateTimeStr(addDays(new Date('2024-10-01'), randInt(10, 16))),
        isLate ? 1 : 0, score,
        graded ? 'Bài làm tốt, trình bày rõ ràng.' : null,
        graded ? randFloat(0, 30, 1) : null, null,
        graded ? pick(usersByRole.lecturer).id : null,
        graded ? toDateTimeStr(new Date()) : null,
      ]);
      submissionMetas.push({ assignmentId: a.id, studentId: sid, graded });
    });
  });
  const submissionCols = ['assignment_id', 'student_id', 'submitted_text', 'file_path', 'submitted_at', 'is_late', 'score', 'feedback', 'similarity_score', 'similarity_with', 'graded_by', 'graded_at'];
  const submissionIds = await bulkInsert(conn, 'assignment_submissions', submissionCols, submissionRows);
  const submissions = submissionMetas.map((m, i) => ({ ...m, id: submissionIds[i] }));
  console.log(`  ✓ assignment_submissions: ${submissions.length} dòng`);

  // ---- 3. rubrics + rubric_criteria (1 rubric cho 1/3 số bài tập) ----------------
  const rubricTargets = pickMany(assignments, Math.floor(assignments.length / 3));
  const rubricRows = rubricTargets.map((a) => [a.id, 'Rubric chấm điểm']);
  const rubricIds = await bulkInsert(conn, 'rubrics', ['assignment_id', 'title'], rubricRows);
  const rubrics = rubricTargets.map((a, i) => ({ id: rubricIds[i], assignmentId: a.id }));
  console.log(`  ✓ rubrics: ${rubrics.length} dòng`);

  const CRITERIA_NAMES = ['Nội dung & độ chính xác', 'Trình bày & bố cục', 'Tính sáng tạo / mở rộng'];
  const criteriaRows = [];
  const criteriaMetas = [];
  rubrics.forEach((r) => {
    CRITERIA_NAMES.forEach((name, idx) => {
      criteriaRows.push([r.id, name, idx === 0 ? 5 : idx === 1 ? 3 : 2, idx + 1]);
      criteriaMetas.push({ rubricId: r.id, assignmentId: r.assignmentId, maxPoints: idx === 0 ? 5 : idx === 1 ? 3 : 2 });
    });
  });
  const criteriaIds = await bulkInsert(conn, 'rubric_criteria', ['rubric_id', 'name', 'max_points', 'sort_order'], criteriaRows);
  const criteria = criteriaMetas.map((m, i) => ({ ...m, id: criteriaIds[i] }));
  console.log(`  ✓ rubric_criteria: ${criteria.length} dòng`);

  // ---- 4. submission_rubric_scores (chấm theo rubric cho các bài đã chấm) -------
  const srsRows = [];
  rubrics.forEach((r) => {
    const relatedCriteria = criteria.filter((c) => c.rubricId === r.id);
    const relatedSubmissions = submissions.filter((s) => s.assignmentId === r.assignmentId && s.graded);
    relatedSubmissions.forEach((s) => {
      relatedCriteria.forEach((c) => {
        srsRows.push([s.id, c.id, randFloat(c.maxPoints * 0.6, c.maxPoints, 1), null]);
      });
    });
  });
  await bulkInsertNoId(conn, 'submission_rubric_scores', ['submission_id', 'criteria_id', 'score', 'comment'], srsRows);
  console.log(`  ✓ submission_rubric_scores: ${srsRows.length} dòng`);

  return { assignments, submissions };
}

// ============================================================================
//  PHẦN X — QUIZ & THI TRỰC TUYẾN
// ============================================================================
async function seedPhanX_QuizThi(conn, p1, p2, p4_5, p6) {
  console.log('\n[PHẦN X] Quiz & Thi trực tuyến...');
  const { usersByRole } = p1;
  const { subjects, classSections } = p4_5;

  const [enrollRows] = await conn.query("SELECT student_id, class_section_id FROM enrollments WHERE status = 'enrolled'");
  const studentsByClass = {};
  enrollRows.forEach((r) => {
    if (!studentsByClass[r.class_section_id]) studentsByClass[r.class_section_id] = [];
    studentsByClass[r.class_section_id].push(r.student_id);
  });

  // ---- 1. question_bank (5 câu / môn, đa số trắc nghiệm) -------------------------
  const questionRows = [];
  const questionMetas = [];
  subjects.forEach((s) => {
    for (let i = 1; i <= 5; i++) {
      const isEssay = i === 5; // câu cuối là tự luận
      questionRows.push([
        s.id, isEssay ? 'essay' : 'mcq',
        `Câu hỏi ${i} thuộc học phần "${s.name}": Hãy trình bày/​chọn đáp án đúng cho nội dung trọng tâm phần ${i}.`,
        isEssay ? null : JSON.stringify(['Đáp án A', 'Đáp án B', 'Đáp án C', 'Đáp án D']),
        isEssay ? null : randInt(0, 3),
        pick(['easy', 'medium', 'medium', 'hard']),
        s.code,
        'active',
        pick(usersByRole.lecturer).id,
      ]);
      questionMetas.push({ subjectId: s.id, isEssay });
    }
  });
  const questionCols = ['subject_id', 'type', 'content', 'options_json', 'correct_index', 'difficulty', 'tags', 'status', 'created_by'];
  const questionIds = await bulkInsert(conn, 'question_bank', questionCols, questionRows);
  const questions = questionMetas.map((m, i) => ({ ...m, id: questionIds[i] }));
  console.log(`  ✓ question_bank: ${questions.length} dòng`);

  // ---- 2. exams (1 giữa kỳ + 1 cuối kỳ / lớp) ------------------------------------
  const examRows = [];
  const examMetas = [];
  classSections.forEach((cs) => {
    [
      { type: 'midterm', start: '2024-10-28 07:30:00', end: '2024-10-28 08:30:00', duration: 60 },
      { type: 'final', start: '2024-12-16 07:30:00', end: '2024-12-16 09:00:00', duration: 90 },
    ].forEach((e) => {
      examRows.push([
        cs.id, `${e.type === 'midterm' ? 'Kiểm tra giữa kỳ' : 'Thi cuối kỳ'} - ${cs.subjectName}`,
        e.type, e.duration, e.start, e.end, 'ended', 1, e.type === 'final' ? 1 : 0,
        5, 1, 1, cs.lecturerId,
      ]);
      examMetas.push({ classSectionId: cs.id, subjectId: cs.subjectId, type: e.type });
    });
  });
  const examCols = ['class_section_id', 'title', 'exam_type', 'duration', 'start_time', 'end_time', 'status', 'shuffle_questions', 'lock_browser', 'passing_score', 'max_attempts', 'is_published_result', 'created_by'];
  const examIds = await bulkInsert(conn, 'exams', examCols, examRows);
  const exams = examMetas.map((m, i) => ({ ...m, id: examIds[i] }));
  console.log(`  ✓ exams: ${exams.length} dòng`);

  // ---- 3. exam_questions (gán 5 câu của môn vào mỗi đề thi) ----------------------
  const examQuestionRows = [];
  exams.forEach((e) => {
    const subjectQuestions = questions.filter((q) => q.subjectId === e.subjectId);
    subjectQuestions.forEach((q, idx) => examQuestionRows.push([e.id, q.id, idx + 1]));
  });
  await bulkInsertNoId(conn, 'exam_questions', ['exam_id', 'question_id', 'sort_order'], examQuestionRows);
  console.log(`  ✓ exam_questions: ${examQuestionRows.length} dòng`);

  // ---- 4. exam_attempts (đa số SV trong lớp tham gia thi) ------------------------
  const attemptRows = [];
  const attemptMetas = [];
  exams.forEach((e) => {
    const studentIds = studentsByClass[e.classSectionId] || [];
    studentIds.forEach((sid) => {
      if (!chance(90)) return; // ~10% sinh viên vắng thi
      attemptRows.push([e.id, sid, toDateTimeStr(new Date(e.classSectionId ? '2024-10-28 07:30:00' : '2024-10-28 07:30:00'))]);
      attemptMetas.push({ examId: e.id, studentId: sid, classSectionId: e.classSectionId, subjectId: e.subjectId });
    });
  });
  await bulkInsertNoId(conn, 'exam_attempts', ['exam_id', 'student_id', 'started_at'], attemptRows);
  console.log(`  ✓ exam_attempts: ${attemptRows.length} dòng`);

  // ---- 5. exam_results (chấm kết quả cho mỗi lượt thi) ---------------------------
  const resultRows = [];
  const resultMetas = [];
  attemptMetas.forEach((att) => {
    const subjectQuestions = questions.filter((q) => q.subjectId === att.subjectId);
    const mcqCount = subjectQuestions.filter((q) => !q.isEssay).length;
    const correctCount = randInt(0, mcqCount);
    const score = randFloat(2, 10, 1);
    const status = score >= 5 ? 'pass' : 'fail';
    const answersJson = JSON.stringify(subjectQuestions.filter((q) => !q.isEssay).map(() => randInt(0, 3)));
    resultRows.push([
      att.studentId, att.examId, att.classSectionId, answersJson,
      'Bài làm tự luận của sinh viên (dữ liệu mẫu).',
      score, 10, correctCount, subjectQuestions.length, status,
      randInt(600, 5400), toDateTimeStr(new Date()),
      pick(usersByRole.lecturer).id, toDateTimeStr(new Date()),
    ]);
    resultMetas.push({ studentId: att.studentId, examId: att.examId, status, score });
  });
  const resultCols = ['student_id', 'exam_id', 'class_section_id', 'answers_json', 'essay_answer', 'score', 'max_score', 'correct_count', 'total_questions', 'status', 'time_spent', 'submitted_at', 'graded_by', 'graded_at'];
  const resultIds = await bulkInsert(conn, 'exam_results', resultCols, resultRows);
  const results = resultMetas.map((m, i) => ({ ...m, id: resultIds[i] }));
  console.log(`  ✓ exam_results: ${results.length} dòng`);

  // ---- 6. anti_cheat_logs (vài log gian lận mẫu, ~5% lượt thi) -------------------
  const cheatRows = [];
  pickMany(attemptMetas, Math.max(1, Math.floor(attemptMetas.length * 0.05))).forEach((att) => {
    cheatRows.push([att.examId, att.studentId, pick(['tab_blur', 'fullscreen_exit', 'copy_attempt', 'right_click'])]);
  });
  await bulkInsertNoId(conn, 'anti_cheat_logs', ['exam_id', 'student_id', 'event_type'], cheatRows);
  console.log(`  ✓ anti_cheat_logs: ${cheatRows.length} dòng`);

  // ---- 7. regrade_requests (SV bị fail xin phúc khảo, ~30% trường hợp fail) -----
  const failResults = results.filter((r) => r.status === 'fail');
  const regradeRows = pickMany(failResults, Math.floor(failResults.length * 0.3)).map((r) => {
    const resolved = chance(60);
    return [
      r.id, r.studentId, 'Em thấy điểm chưa đúng với bài làm, kính mong thầy/cô xem lại giúp em.',
      resolved ? pick(['approved', 'rejected']) : 'pending',
      resolved ? randFloat(5, 7, 1) : null,
      resolved ? pick(usersByRole.lecturer).id : null,
      resolved ? toDateTimeStr(new Date()) : null,
    ];
  });
  await bulkInsertNoId(
    conn, 'regrade_requests',
    ['exam_result_id', 'student_id', 'reason', 'status', 'new_score', 'resolved_by', 'resolved_at'],
    regradeRows,
  );
  console.log(`  ✓ regrade_requests: ${regradeRows.length} dòng`);

  return { results };
}

// ============================================================================
//  PHẦN XI — ĐIỂM SỐ TỔNG KẾT MÔN HỌC
// ============================================================================
function calcLetterAndGpa(total) {
  if (total >= 9.0) return ['A+', 4.0];
  if (total >= 8.5) return ['A', 3.7];
  if (total >= 8.0) return ['B+', 3.5];
  if (total >= 7.0) return ['B', 3.0];
  if (total >= 6.5) return ['C+', 2.5];
  if (total >= 5.5) return ['C', 2.0];
  if (total >= 5.0) return ['D+', 1.5];
  if (total >= 4.0) return ['D', 1.0];
  return ['F', 0.0];
}

async function seedPhanXI_DiemTongKet(conn, p1, p2, p4_5, p6) {
  console.log('\n[PHẦN XI] Điểm số tổng kết môn học...');
  const { usersByRole } = p1;

  const [enrollRows] = await conn.query("SELECT student_id, class_section_id FROM enrollments WHERE status = 'enrolled'");

  const gradeRows = enrollRows.map((r) => {
    const processScore = randFloat(5, 10, 1);
    const midtermScore = randFloat(3, 10, 1);
    const finalScore = randFloat(3, 10, 1);
    const total = Number((processScore * 0.3 + midtermScore * 0.3 + finalScore * 0.4).toFixed(2));
    const [letter, gpa] = calcLetterAndGpa(total);
    const status = total >= 5 ? 'pass' : 'fail';
    return [
      r.student_id, r.class_section_id, processScore, midtermScore, finalScore, total,
      letter, gpa, status, 1, pick(usersByRole.training).id,
    ];
  });
  const gradeCols = ['student_id', 'class_section_id', 'process_score', 'midterm_score', 'final_score', 'total_score', 'letter_grade', 'gpa4_point', 'status', 'is_published', 'updated_by'];
  await bulkInsertNoId(conn, 'course_grades', gradeCols, gradeRows);
  console.log(`  ✓ course_grades: ${gradeRows.length} dòng`);
}

// ============================================================================
//  PHẦN XII — TÀI CHÍNH (học phí, thanh toán, hoá đơn, hoàn tiền)
// ============================================================================
async function seedPhanXII_TaiChinh(conn, p1, p2) {
  console.log('\n[PHẦN XII] Tài chính...');
  const { usersByRole } = p1;
  const { majors, currentYear, previousYear, studentCohortMap, cohorts } = p2;
  const majorIdByCohortId = Object.fromEntries(cohorts.map((c) => [c.id, c.majorId]));

  // ---- 1. tuition_rates (đơn giá / tín chỉ theo từng ngành x niên khoá) --------
  const rateRows = [];
  const rateMetas = [];
  [previousYear, currentYear].forEach((year) => {
    majors.forEach((m) => {
      const price = randInt(450, 650) * 1000;
      rateRows.push([year.id, m.id, price]);
      rateMetas.push({ yearId: year.id, majorId: m.id, price });
    });
  });
  const rateIds = await bulkInsert(conn, 'tuition_rates', ['academic_year_id', 'major_id', 'price_per_credit'], rateRows);
  const rates = rateMetas.map((m, i) => ({ ...m, id: rateIds[i] }));
  console.log(`  ✓ tuition_rates: ${rates.length} dòng`);

  // ---- 2. student_tuition (học phí HK1-2024-2025 của từng sinh viên) -----------
  const [enrollCountRows] = await conn.query(
    `SELECT e.student_id, COUNT(*) AS num_classes
     FROM enrollments e WHERE e.status = 'enrolled' GROUP BY e.student_id`,
  );
  const numClassesByStudent = Object.fromEntries(enrollCountRows.map((r) => [r.student_id, r.num_classes]));

  const tuitionRows = [];
  const tuitionMetas = [];
  studentCohortMap.forEach((s) => {
    const majorId = majorIdByCohortId[s.cohortId];
    const rate = rates.find((r) => r.yearId === currentYear.id && r.majorId === majorId) || rates[0];
    const totalCredits = (numClassesByStudent[s.userId] || 3) * 3; // ước lượng 3 tín chỉ / lớp
    const amountDue = totalCredits * rate.price;
    const status = pick(['paid', 'paid', 'partial', 'unpaid', 'overdue']);
    const amountPaid = status === 'paid' ? amountDue : status === 'partial' ? Math.round(amountDue * randFloat(0.3, 0.7) / 1000) * 1000 : 0;
    tuitionRows.push([
      s.userId, 'HK1-2024-2025', totalCredits, amountDue, amountPaid,
      '2024-10-15', status,
    ]);
    tuitionMetas.push({ userId: s.userId, amountDue, amountPaid, status });
  });
  const tuitionCols = ['student_id', 'semester', 'total_credits', 'amount_due', 'amount_paid', 'due_date', 'status'];
  const tuitionIds = await bulkInsert(conn, 'student_tuition', tuitionCols, tuitionRows);
  const tuitions = tuitionMetas.map((m, i) => ({ ...m, id: tuitionIds[i] }));
  console.log(`  ✓ student_tuition: ${tuitions.length} dòng`);

  // ---- 3. payments (1-2 lần đóng / SV đã đóng 1 phần hoặc đủ) --------------------
  const paymentRows = [];
  const paymentMetas = [];
  tuitions.forEach((t) => {
    if (t.status === 'unpaid') return;
    const method = pick(['cash', 'bank_transfer', 'online_test']);
    paymentRows.push([
      t.id, t.amountPaid, method, 'success',
      `TXN${Date.now()}${randInt(100, 999)}`, method === 'online_test' ? 1 : 0,
      method === 'online_test' ? null : pick(usersByRole.accountant).id,
      toDateTimeStr(addDays(new Date('2024-10-10'), randInt(0, 20))),
    ]);
    paymentMetas.push({ tuitionId: t.id });
  });
  const paymentCols = ['student_tuition_id', 'amount', 'method', 'status', 'transaction_ref', 'is_test_mode', 'created_by', 'paid_at'];
  const paymentIds = await bulkInsert(conn, 'payments', paymentCols, paymentRows);
  const payments = paymentMetas.map((m, i) => ({ ...m, id: paymentIds[i] }));
  console.log(`  ✓ payments: ${payments.length} dòng`);

  // ---- 4. invoices (1 hoá đơn / lần thanh toán) -----------------------------------
  const invoiceRows = payments.map((p, i) => [
    p.id, `HD-2024-${String(i + 1).padStart(5, '0')}`, `/uploads/invoices/hd_${p.id}.pdf`,
  ]);
  await bulkInsertNoId(conn, 'invoices', ['payment_id', 'invoice_no', 'pdf_path'], invoiceRows);
  console.log(`  ✓ invoices: ${invoiceRows.length} dòng`);

  // ---- 5. refunds (vài SV xin hoàn học phí, ví dụ huỷ đăng ký lớp) ---------------
  const refundCandidates = tuitions.filter((t) => t.amountPaid > 0);
  const refundRows = pickMany(refundCandidates, Math.min(5, refundCandidates.length)).map((t) => {
    const status = pick(['pending', 'approved', 'rejected', 'paid']);
    return [
      t.id, Math.round(t.amountPaid * 0.2 / 1000) * 1000, 'Sinh viên huỷ đăng ký 1 lớp học phần sau khi đã đóng học phí',
      status, status === 'pending' ? null : pick(usersByRole.accountant).id,
      status === 'paid' ? toDateTimeStr(new Date()) : null,
    ];
  });
  await bulkInsertNoId(conn, 'refunds', ['student_tuition_id', 'amount', 'reason', 'status', 'approved_by', 'processed_at'], refundRows);
  console.log(`  ✓ refunds: ${refundRows.length} dòng`);
}

// ============================================================================
//  PHẦN XIII — DÙNG CHUNG TOÀN HỆ THỐNG (đề xuất, thông báo, notifications)
// ============================================================================
async function seedPhanXIII_DungChung(conn, p1, p4_5) {
  console.log('\n[PHẦN XIII] Đề xuất, Thông báo, Notifications...');
  const { usersByRole } = p1;
  const { subjects } = p4_5;

  // ---- 1. proposals (đề xuất mở lớp / mở môn mới) --------------------------------
  const proposalRows = [];
  pickMany(subjects, 6).forEach((s) => {
    const type = chance(70) ? 'open_class' : 'new_subject';
    const status = pick(['pending_training', 'approved', 'rejected']);
    const requester = pick(usersByRole.dept_head).id;
    proposalRows.push([
      type, s.id, type === 'open_class' ? randInt(1, 3) : null, requester,
      status, `Đề xuất ${type === 'open_class' ? 'mở thêm lớp học phần' : 'môn học mới'} cho học kỳ tới`,
      status !== 'pending_training' ? pick(usersByRole.training).id : null,
      status !== 'pending_training' ? toDateTimeStr(new Date()) : null,
      status === 'rejected' ? 'Chưa đủ số lượng sinh viên đăng ký tối thiểu' : null,
    ]);
  });
  await bulkInsertNoId(
    conn, 'proposals',
    ['type', 'subject_id', 'requested_classes', 'requested_by', 'status', 'note', 'resolved_by', 'resolved_at', 'reject_reason'],
    proposalRows,
  );
  console.log(`  ✓ proposals: ${proposalRows.length} dòng`);

  // ---- 2. announcements (thông báo chung toàn trường / theo vai trò) -------------
  const announcementDefs = [
    ['Lịch nghỉ Tết Nguyên Đán 2025', 'Nhà trường thông báo lịch nghỉ Tết từ ngày 25/01 đến hết 02/02/2025. Sinh viên và giảng viên xem chi tiết lịch học bù trong file đính kèm.', 'general', null, 1],
    ['Thông báo đóng học phí HK1-2024-2025', 'Đề nghị sinh viên hoàn tất đóng học phí trước ngày 15/10/2024 để tránh bị khoá tài khoản.', 'finance', 'student', 1],
    ['Lịch thi cuối kỳ HK1-2024-2025', 'Phòng Đào tạo thông báo lịch thi cuối kỳ chính thức, sinh viên xem lịch thi chi tiết theo từng lớp học phần.', 'academic', 'student,lecturer', 0],
    ['Hội thảo nghiên cứu khoa học sinh viên', 'Khoa Công nghệ Thông tin tổ chức hội thảo NCKH sinh viên, đăng ký tham gia trước 10/11/2024.', 'event', null, 0],
    ['Yêu cầu nộp báo cáo đánh giá giảng viên HK1', 'Phòng Nhân sự đề nghị các trưởng khoa hoàn tất đánh giá giảng viên trước cuối học kỳ.', 'general', 'dept_head,hr', 0],
  ];
  const announcementRows = announcementDefs.map((a) => [...a.slice(0, 4), a[4], pick(usersByRole.training.concat(usersByRole.admin)).id]);
  await bulkInsertNoId(
    conn, 'announcements',
    ['title', 'content', 'type', 'target_roles', 'is_pinned', 'created_by'],
    announcementRows,
  );
  console.log(`  ✓ announcements: ${announcementRows.length} dòng`);

  // ---- 3. notifications (thông báo cá nhân hoá cho từng user) --------------------
  const NOTI_TEMPLATES = [
    ['Bạn có bài tập mới cần nộp trước hạn.', 'assignment'],
    ['Điểm thi của bạn đã được công bố.', 'grade'],
    ['Học phí học kỳ này sắp đến hạn thanh toán.', 'finance'],
    ['Có thông báo mới từ Phòng Đào tạo.', 'announcement'],
    ['Lớp học phần bạn đăng ký đã được mở.', 'class'],
  ];
  const allUsers = [
    ...usersByRole.student, ...usersByRole.lecturer, ...usersByRole.training,
    ...usersByRole.hr, ...usersByRole.accountant, ...usersByRole.dept_head,
  ];
  const notificationRows = [];
  pickMany(allUsers, Math.min(120, allUsers.length)).forEach((u) => {
    const numNoti = randInt(1, 3);
    for (let i = 0; i < numNoti; i++) {
      const [msg, type] = pick(NOTI_TEMPLATES);
      notificationRows.push([u.id, msg, type, chance(50) ? 1 : 0]);
    }
  });
  await bulkInsertNoId(conn, 'notifications', ['user_id', 'message', 'type', 'is_read'], notificationRows);
  console.log(`  ✓ notifications: ${notificationRows.length} dòng`);
}

// ============================================================================
//  teaching_hours_log (đặt riêng vì cần class_sections đã tồn tại — PHẦN III mở rộng)
// ============================================================================
async function seedTeachingHoursLog(conn, p3, p4_5) {
  console.log('\n[Bổ sung] teaching_hours_log...');
  const { classSections } = p4_5;
  const rows = [];
  classSections.forEach((cs) => {
    for (let w = 1; w <= 3; w++) {
      rows.push([cs.lecturerId, cs.id, toDateStr(addDays(new Date('2024-09-09'), w * 7)), 2.0, null]);
    }
  });
  await bulkInsertNoId(conn, 'teaching_hours_log', ['lecturer_id', 'class_section_id', 'session_date', 'hours', 'note'], rows);
  console.log(`  ✓ teaching_hours_log: ${rows.length} dòng`);
}

// ----------------------------------------------------------------------------
// CHẠY SCRIPT
// ----------------------------------------------------------------------------
main();
