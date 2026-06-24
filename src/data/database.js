// ╔══════════════════════════════════════════════════════════════╗
// ║              MOCK DATA - CƠ SỞ DỮ LIỆU GIẢ LẬP             ║
// ║  File này đóng vai trò như "Database" chạy trong RAM/       ║
// ║  localStorage. Khi deploy thật, thay bằng API calls.        ║
// ╚══════════════════════════════════════════════════════════════╝

// ================================================================
// CONSTANTS - Hằng số dùng chung toàn app
// ================================================================

/**
 * ROLES - Tên các role trong hệ thống
 * Dùng để so sánh, tránh gõ sai chuỗi (typo)
 * Ví dụ: ROLES.ADMIN thay vì gõ 'admin'
 */
export const ROLES = {
  ADMIN: 'admin',
  HR: 'hr',
  PRINCIPAL: 'principal',    // Hiệu Trưởng
  TRAINING: 'training',      // Phòng Đào Tạo
  DEPT_HEAD: 'depthead',     // Trưởng Bộ Môn
  LECTURER: 'lecturer',      // Giảng Viên
  STUDENT: 'student',        // Sinh Viên
  ACCOUNTANT: 'accountant',  // Kế Toán — vai trò mới cho Phần XII Tài chính
};

/**
 * ROLE_LABELS - Nhãn tiếng Việt cho từng role
 * Dùng để hiển thị trên UI (badge, dropdown...)
 */
export const ROLE_LABELS = {
  admin: 'Admin',
  hr: 'HR',
  principal: 'Hiệu Trưởng',
  training: 'Phòng Đào Tạo',
  depthead: 'Trưởng Bộ Môn',
  lecturer: 'Giảng Viên',
  student: 'Sinh Viên',
  accountant: 'Kế Toán',
};

/**
 * ROLE_COLORS - Màu badge Tailwind cho từng role
 * Các class này đã được định nghĩa trong index.css
 */
export const ROLE_COLORS = {
  admin: 'badge-red',
  hr: 'badge-purple',
  principal: 'badge-blue',
  training: 'badge-orange',
  depthead: 'badge-yellow',
  lecturer: 'badge-green',
  student: 'badge-gray',
  accountant: 'badge-purple',
};

/**
 * SUBJECT_STATUS - Trạng thái môn học trong luồng duyệt
 * Luồng: draft → pending_training → pending_principal → approved/rejected
 */
export const SUBJECT_STATUS = {
  DRAFT: 'draft',
  PENDING_TRAINING: 'pending_training',   // Chờ Phòng ĐT xem xét
  PENDING_PRINCIPAL: 'pending_principal', // Chờ Hiệu Trưởng phê duyệt
  APPROVED: 'approved',
  REJECTED: 'rejected',
};

// ================================================================
// initialData - Dữ liệu khởi tạo khi lần đầu chạy ứng dụng
// Mỗi array là một "bảng" trong database
// ================================================================
export const initialData = {

  // ==============================================================
  // BẢNG USERS - Tài khoản người dùng
  // Quan hệ: mỗi user có 1 role, 1 status
  // Mật khẩu lưu dạng plaintext vì đây là demo
  // (thực tế phải hash bằng bcrypt)
  // ==============================================================
  users: [
    // ─── ADMIN (quản trị tối cao) ───
    {
      id: 1,
      username: 'admin',          // Tên đăng nhập
      password: '123456',         // Mật khẩu (demo, thực tế phải hash)
      fullName: 'Admin Hệ Thống',
      role: 'admin',              // Quyền: tạo HR + Hiệu Trưởng
      email: 'admin@lms.edu.vn',
      avatar: null,               // null = dùng avatar chữ cái đầu
      status: 'active',           // 'active' | 'inactive' (soft delete)
      phone: '0901000001',
      department: 'Ban Giám Hiệu',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 2,
      username: 'admin2',
      password: '123456',
      fullName: 'Nguyễn Quản Trị',
      role: 'admin',
      email: 'admin2@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000002',
      department: 'Ban Giám Hiệu',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 3,
      username: 'admin3',
      password: '123456',
      fullName: 'Trần Hệ Thống',
      role: 'admin',
      email: 'admin3@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000003',
      department: 'Phòng IT',
      createdAt: '2024-01-01T00:00:00.000Z',
    },

    // ─── HR (Nhân sự) ───
    {
      id: 4,
      username: 'hr01',
      password: '123456',
      fullName: 'Trần Thị Hương',
      role: 'hr',                 // Quyền: tạo Training, DeptHead, Lecturer, Student
      email: 'hr@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000004',
      department: 'Phòng Nhân Sự',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 5,
      username: 'hr02',
      password: '123456',
      fullName: 'Lê Minh Nhân',
      role: 'hr',
      email: 'hr2@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000005',
      department: 'Phòng Nhân Sự',
      createdAt: '2024-01-01T00:00:00.000Z',
    },

    // ─── HIỆU TRƯỞNG (Principal) ───
    {
      id: 6,
      username: 'hieut',
      password: '123456',
      fullName: 'PGS.TS Nguyễn Văn An',
      role: 'principal',          // Quyền: phê duyệt môn học cuối cùng
      email: 'hieut@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000006',
      department: 'Ban Giám Hiệu',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 7,
      username: 'hieupho',
      password: '123456',
      fullName: 'TS. Trần Thị Bình',
      role: 'principal',          // Hiệu Phó cũng có quyền Hiệu Trưởng
      email: 'hieupho@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000007',
      department: 'Ban Giám Hiệu',
      createdAt: '2024-01-01T00:00:00.000Z',
    },

    // ─── PHÒNG ĐÀO TẠO ───
    {
      id: 8,
      username: 'daotao',
      password: '123456',
      fullName: 'Lê Thị Mai',
      role: 'training',           // Quyền: quản lý môn học, lớp học, xét đề xuất
      email: 'daotao@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000008',
      department: 'Phòng Đào Tạo',
      createdAt: '2024-01-01T00:00:00.000Z',
    },

    // ─── TRƯỞNG BỘ MÔN ───
    {
      id: 9,
      username: 'truongbm',
      password: '123456',
      fullName: 'TS. Phạm Văn Bộ',
      role: 'depthead',           // Quyền: đề xuất, quản lý lớp, phân công GV
      email: 'tbm@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000009',
      department: 'Khoa CNTT',
      createdAt: '2024-01-01T00:00:00.000Z',
    },

    // ─── GIẢNG VIÊN ───
    {
      id: 10,
      username: 'giangvien',
      password: '123456',
      fullName: 'ThS. Hoàng Thị Lan',
      role: 'lecturer',           // Quyền: tạo bài giảng, đề thi, xem SV
      email: 'gv@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000010',
      department: 'Khoa CNTT',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 11,
      username: 'giangvien2',
      password: '123456',
      fullName: 'ThS. Trần Quốc Bảo',
      role: 'lecturer',
      email: 'gv2@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000011',
      department: 'Khoa CNTT',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 12,
      username: 'giangvien3',
      password: '123456',
      fullName: 'TS. Nguyễn Minh Tuấn',
      role: 'lecturer',
      email: 'gv3@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000012',
      department: 'Khoa CNTT',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 13,
      username: 'giangvien4',
      password: '123456',
      fullName: 'ThS. Võ Thị Hoa',
      role: 'lecturer',
      email: 'gv4@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000013',
      department: 'Khoa Toán',
      createdAt: '2024-01-01T00:00:00.000Z',
    },

    // ─── SINH VIÊN ───
    {
      id: 14,
      username: 'sinhvien',
      password: '123456',
      fullName: 'Nguyễn Văn Sinh',
      role: 'student',            // Quyền: đăng ký lớp, học, thi, xem điểm
      email: 'sv@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000014',
      studentId: 'SV2024001',     // Mã sinh viên
      course: 'Công Nghệ Thông Tin',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 15,
      username: 'sinhvien2',
      password: '123456',
      fullName: 'Lê Thị Bảo',
      role: 'student',
      email: 'sv2@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000015',
      studentId: 'SV2024002',
      course: 'Công Nghệ Thông Tin',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 16,
      username: 'sinhvien3',
      password: '123456',
      fullName: 'Trần Minh Khoa',
      role: 'student',
      email: 'sv3@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000016',
      studentId: 'SV2024003',
      course: 'Khoa Học Máy Tính',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 17,
      username: 'sinhvien4',
      password: '123456',
      fullName: 'Phạm Thị Ngọc',
      role: 'student',
      email: 'sv4@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000017',
      studentId: 'SV2024004',
      course: 'Công Nghệ Thông Tin',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 18,
      username: 'sinhvien5',
      password: '123456',
      fullName: 'Hoàng Văn Đức',
      role: 'student',
      email: 'sv5@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000018',
      studentId: 'SV2024005',
      course: 'Hệ Thống Thông Tin',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 19,
      username: 'sinhvien6',
      password: '123456',
      fullName: 'Vũ Thị Thanh',
      role: 'student',
      email: 'sv6@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000019',
      studentId: 'SV2024006',
      course: 'Công Nghệ Thông Tin',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 20,
      username: 'sinhvien7',
      password: '123456',
      fullName: 'Đỗ Quang Huy',
      role: 'student',
      email: 'sv7@lms.edu.vn',
      avatar: null,
      status: 'active',
      phone: '0901000020',
      studentId: 'SV2024007',
      course: 'Khoa Học Máy Tính',
      createdAt: '2024-01-01T00:00:00.000Z',
    },
  ],

  // ==============================================================
  // BẢNG SUBJECTS - Môn học
  // Luồng trạng thái: pending_training → pending_principal → approved
  // ==============================================================
  subjects: [
    {
      id: 1,
      name: 'Lập Trình Java',
      code: 'JAVA101',
      credits: 3,
      status: 'approved',         // Đã được Hiệu Trưởng phê duyệt
      createdBy: 8,               // ID người tạo (Phòng ĐT)
      proposedBy: null,           // null = Phòng ĐT tự tạo, số = Trưởng BM đề xuất
      description: 'Lập trình hướng đối tượng với Java, từ cơ bản đến nâng cao',
      rejectReason: null,         // Lý do từ chối (nếu có)
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 2,
      name: 'Lập Trình C#',
      code: 'CSHARP101',
      credits: 3,
      status: 'approved',
      createdBy: 8,
      proposedBy: null,
      description: 'Lập trình C# và .NET Framework cơ bản đến nâng cao',
      rejectReason: null,
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 3,
      name: 'Cơ Sở Dữ Liệu',
      code: 'DB101',
      credits: 3,
      status: 'approved',
      createdBy: 8,
      proposedBy: null,
      description: 'Thiết kế và quản lý cơ sở dữ liệu quan hệ với SQL',
      rejectReason: null,
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 4,
      name: 'Lập Trình Web',
      code: 'WEB101',
      credits: 3,
      status: 'approved',
      createdBy: 8,
      proposedBy: null,
      description: 'HTML, CSS, JavaScript và các framework hiện đại',
      rejectReason: null,
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: 5,
      name: 'Trí Tuệ Nhân Tạo',
      code: 'AI101',
      credits: 3,
      status: 'pending_principal', // Đang chờ Hiệu Trưởng phê duyệt
      createdBy: 8,
      proposedBy: 9,               // Trưởng BM (id=9) đề xuất
      description: 'Giới thiệu AI, Machine Learning và Deep Learning',
      rejectReason: null,
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 6,
      name: 'Blockchain & Web3',
      code: 'BC101',
      credits: 2,
      status: 'pending_training',  // Đang chờ Phòng ĐT xem xét
      createdBy: 9,
      proposedBy: 9,
      description: 'Công nghệ Blockchain và ứng dụng thực tế',
      rejectReason: null,
      createdAt: new Date(Date.now() - 43200000).toISOString(),
    },
    {
      id: 7,
      name: 'An Toàn Thông Tin',
      code: 'SEC101',
      credits: 3,
      status: 'approved',
      createdBy: 8,
      proposedBy: null,
      description: 'Bảo mật hệ thống, mã hóa và phòng chống tấn công mạng',
      rejectReason: null,
      createdAt: '2024-01-02T00:00:00.000Z',
    },
  ],

  // ==============================================================
  // BẢNG CLASSES - Lớp học
  // Mỗi lớp thuộc 1 môn, có 1 Trưởng BM quản lý, 1 GV dạy
  // ==============================================================
  classes: [
    {
      id: 1,
      subjectId: 1,                  // FK → subjects.id (môn Java)
      name: 'Java - Nhóm 01',
      capacity: 5,                   // Sĩ số tối đa
      enrolled: 1,                   // Cache (cần đếm lại từ enrollments khi xử lý)
      schedule: 'Thứ 2 & 4 | 07:30 - 09:30',
      status: 'open',                // 'open' | 'full' | 'closed' | 'in_progress'
      deptHeadId: 9,                 // FK → users.id (Trưởng BM quản lý)
      lecturerId: 10,                // FK → users.id (GV dạy)
      semester: 'HK1-2024',
      room: 'P.201',
      startDate: '2024-02-01',
      endDate: '2024-06-30',
    },
    {
      id: 2,
      subjectId: 1,
      name: 'Java - Nhóm 02',
      capacity: 3,
      enrolled: 0,
      schedule: 'Thứ 3 & 5 | 09:30 - 11:30',
      status: 'open',
      deptHeadId: 9,
      lecturerId: 11,
      semester: 'HK1-2024',
      room: 'P.202',
      startDate: '2024-02-01',
      endDate: '2024-06-30',
    },
    {
      id: 3,
      subjectId: 2,
      name: 'C# - Nhóm 01',
      capacity: 4,
      enrolled: 1,
      schedule: 'Thứ 2 & 4 | 13:30 - 15:30',
      status: 'open',
      deptHeadId: 9,
      lecturerId: 10,
      semester: 'HK1-2024',
      room: 'P.203',
      startDate: '2024-02-01',
      endDate: '2024-06-30',
    },
    {
      id: 4,
      subjectId: 3,
      name: 'CSDL - Nhóm 01',
      capacity: 3,
      enrolled: 0,
      schedule: 'Thứ 6 | 07:30 - 11:30',
      status: 'open',
      deptHeadId: 9,
      lecturerId: null,              // null = chưa phân công GV
      semester: 'HK1-2024',
      room: 'P.204',
      startDate: '2024-02-01',
      endDate: '2024-06-30',
    },
    {
      id: 5,
      subjectId: 4,
      name: 'Web - Nhóm 01',
      capacity: 4,
      enrolled: 0,
      schedule: 'Thứ 3 & 5 | 13:30 - 15:30',
      status: 'open',
      deptHeadId: 9,
      lecturerId: 12,
      semester: 'HK1-2024',
      room: 'P.Lab01',
      startDate: '2024-02-01',
      endDate: '2024-06-30',
    },
  ],

  // ==============================================================
  // BẢNG PROPOSALS - Đề xuất mở lớp từ Trưởng BM
  // ==============================================================
  proposals: [
    {
      id: 1,
      type: 'open_class',           // 'open_class' | 'new_subject'
      subjectId: 1,
      requestedClasses: 2,          // Số lớp muốn mở thêm
      requestedBy: 9,               // FK → users.id (Trưởng BM gửi)
      status: 'pending_training',   // 'pending_training' | 'approved' | 'rejected'
      note: 'Nhu cầu học Java tăng cao, đề nghị mở thêm 2 lớp HK2',
      createdAt: new Date(Date.now() - 7200000).toISOString(),
      resolvedBy: null,             // ID người xét duyệt
      resolvedAt: null,
      rejectReason: null,
    },
  ],

  // ==============================================================
  // BẢNG ENROLLMENTS - Đăng ký học
  // Quan hệ nhiều-nhiều giữa Student và Class
  // ==============================================================
  enrollments: [
    {
      id: 1,
      studentId: 14,                 // FK → users.id (SV Nguyễn Văn Sinh)
      classId: 1,                    // FK → classes.id (Java Nhóm 01)
      status: 'enrolled',            // 'enrolled' | 'cancelled'
      enrolledAt: '2024-01-15T08:00:00.000Z',
    },
    {
      id: 2,
      studentId: 15,                 // SV Lê Thị Bảo
      classId: 3,                    // C# Nhóm 01
      status: 'enrolled',
      enrolledAt: '2024-01-15T08:05:00.000Z',
    },
    {
      id: 3,
      studentId: 16,                 // SV Trần Minh Khoa
      classId: 1,                    // Java Nhóm 01
      status: 'enrolled',
      enrolledAt: '2024-01-15T08:10:00.000Z',
    },
  ],

  // ==============================================================
  // BẢNG LESSONS - Bài giảng
  // Mỗi bài giảng thuộc 1 lớp, do GV tạo
  // ==============================================================
  lessons: [
    {
      id: 1,
      classId: 1,                    // FK → classes.id
      title: 'Bài 1: Giới Thiệu Java',
      // Nội dung dạng Markdown, app sẽ render thành HTML
      content: '## Java là gì?\n\nJava là ngôn ngữ lập trình **hướng đối tượng** do Sun Microsystems phát triển năm 1995.\n\n### Đặc điểm nổi bật:\n- ✅ Platform Independent (WORA - Write Once, Run Anywhere)\n- ✅ Object-Oriented Programming (OOP)\n- ✅ Strongly Typed Language\n- ✅ Garbage Collection tự động\n\n### Hello World:\n\n```java\npublic class HelloWorld {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n```',
      fileUrl: null,                 // URL tài liệu đính kèm (nếu có)
      order: 1,                      // Thứ tự hiển thị trong danh sách
      createdAt: '2024-02-01T00:00:00.000Z',
    },
    {
      id: 2,
      classId: 1,
      title: 'Bài 2: Biến và Kiểu Dữ Liệu',
      content: '## Biến và Kiểu Dữ Liệu\n\n### Kiểu nguyên thủy (Primitive):\n| Kiểu | Kích thước | Giá trị |\n|------|-----------|----------|\n| `byte` | 1 byte | -128 đến 127 |\n| `int` | 4 bytes | Số nguyên |\n| `double` | 8 bytes | Số thực |\n| `boolean` | 1 bit | true/false |\n| `char` | 2 bytes | Ký tự |\n\n### Khai báo biến:\n```java\nint tuoi = 20;\ndouble diem = 9.5;\nboolean daDangKy = true;\nString hoTen = "Nguyễn Văn A";\n```',
      fileUrl: null,
      order: 2,
      createdAt: '2024-02-08T00:00:00.000Z',
    },
    {
      id: 3,
      classId: 1,
      title: 'Bài 3: Câu Lệnh Điều Khiển',
      content: '## Câu Lệnh Điều Khiển\n\n### if-else:\n```java\nint diem = 75;\nif (diem >= 85) {\n    System.out.println("Xuất sắc");\n} else if (diem >= 70) {\n    System.out.println("Khá");\n} else {\n    System.out.println("Trung bình");\n}\n```\n\n### Vòng lặp for:\n```java\nfor (int i = 1; i <= 5; i++) {\n    System.out.println("Lần " + i);\n}\n```',
      fileUrl: null,
      order: 3,
      createdAt: '2024-02-15T00:00:00.000Z',
    },
  ],

  // ==============================================================
  // BẢNG EXAMS - Bài kiểm tra
  // Mỗi exam có thời gian mở/đóng, thời lượng làm bài
  // ==============================================================
  exams: [
    {
      id: 1,
      classId: 1,
      title: 'Kiểm Tra Giữa Kỳ - Java',
      duration: 30,                  // Số phút làm bài
      // Thời gian mở thi: đã mở (1 tiếng trước)
      startTime: new Date(Date.now() - 3600000).toISOString(),
      // Thời gian đóng thi: còn 24 tiếng
      endTime: new Date(Date.now() + 86400000).toISOString(),
      status: 'active',             // 'active' | 'upcoming' | 'ended'
      shuffleQuestions: false,       // Có trộn câu hỏi không
      passingScore: 5,               // Điểm đạt (trên thang 10)
      maxAttempts: 1,                // Số lần được thi tối đa
      createdAt: '2024-03-01T00:00:00.000Z',
    },
    {
      id: 2,
      classId: 1,
      title: 'Kiểm Tra Cuối Kỳ - Java',
      duration: 60,
      // Sắp diễn ra (7 ngày nữa)
      startTime: new Date(Date.now() + 7 * 86400000).toISOString(),
      endTime: new Date(Date.now() + 8 * 86400000).toISOString(),
      status: 'upcoming',
      shuffleQuestions: true,
      passingScore: 5,
      maxAttempts: 1,
      createdAt: '2024-03-01T00:00:00.000Z',
    },
  ],

  // ==============================================================
  // BẢNG QUESTIONS - Ngân hàng câu hỏi
  // Mỗi câu hỏi thuộc 1 exam, có 4 đáp án và 1 đáp án đúng
  // ==============================================================
  questions: [
    {
      id: 1,
      examId: 1,                     // FK → exams.id
      content: 'Java được phát triển bởi công ty nào?',
      options: ['Sun Microsystems', 'Microsoft', 'Apple', 'Google'],
      correct: 0,                    // Index của đáp án đúng (0 = "Sun Microsystems")
    },
    {
      id: 2,
      examId: 1,
      content: 'Phương thức main() trong Java có cú pháp đúng là?',
      options: [
        'public static void main(String[] args)',
        'void main()',
        'static main(String args)',
        'public void main()'
      ],
      correct: 0,
    },
    {
      id: 3,
      examId: 1,
      content: 'JVM là viết tắt của?',
      options: [
        'Java Virtual Machine',
        'Java Variable Machine',
        'Java Version Manager',
        'Java Visual Mode'
      ],
      correct: 0,
    },
    {
      id: 4,
      examId: 1,
      content: 'Kiểu dữ liệu nào KHÔNG phải kiểu nguyên thủy trong Java?',
      options: ['String', 'int', 'boolean', 'char'],
      correct: 0,                    // String là Reference type, không phải primitive
    },
    {
      id: 5,
      examId: 1,
      content: 'Kết quả của phép tính 10 / 3 trong Java (kiểu int)?',
      options: ['3', '3.33', '3.333...', 'Lỗi biên dịch'],
      correct: 0,                    // Integer division: 10/3 = 3 (bỏ phần thập phân)
    },
    {
      id: 6,
      examId: 1,
      content: 'Từ khóa nào dùng để tạo đối tượng trong Java?',
      options: ['new', 'create', 'make', 'object'],
      correct: 0,
    },
    {
      id: 7,
      examId: 1,
      content: 'Trong Java, một class có thể implements bao nhiêu interface?',
      options: ['Không giới hạn', 'Chỉ 1', 'Tối đa 5', 'Tối đa 10'],
      correct: 0,
    },
    {
      id: 8,
      examId: 1,
      content: 'Vòng lặp nào luôn thực thi ít nhất một lần?',
      options: ['do-while', 'while', 'for', 'for-each'],
      correct: 0,
    },
  ],

  // ==============================================================
  // BẢNG GRADES - Điểm số kết quả thi
  // Được tạo khi SV nộp bài
  // ==============================================================
  grades: [
    {
      id: 1,
      studentId: 14,                 // SV Nguyễn Văn Sinh đã thi
      classId: 1,
      examId: 1,
      score: 8.5,                    // Điểm tính theo: (đúng/tổng) * 10
      maxScore: 10,
      answers: [0, 0, 0, 0, 0, 0, 0, 0], // Câu trả lời của SV (index đáp án chọn)
      submittedAt: new Date(Date.now() - 1800000).toISOString(),
      status: 'pass',                // 'pass' | 'fail' (so với passingScore)
      timeSpent: 1200,               // Giây đã dùng
      correctCount: 7,               // Số câu đúng
      totalQuestions: 8,
    },
  ],

  // ==============================================================
  // BẢNG EXAM_ATTEMPTS - Lần thi của sinh viên
  // Dùng để kiểm tra đã thi chưa (maxAttempts)
  // ==============================================================
  examAttempts: [
    // SV id=14 đã thi exam id=1 → không được thi lại
    { studentId: 14, examId: 1 },
  ],

  // ==============================================================
  // BẢNG NOTIFICATIONS - Thông báo real-time
  // Được tạo tự động khi có sự kiện xảy ra trong hệ thống
  // ==============================================================
  notifications: [
    {
      id: 1,
      userId: 6,                     // Gửi đến Hiệu Trưởng (id=6)
      message: '📋 Phòng Đào Tạo đề xuất môn học mới "Trí Tuệ Nhân Tạo" cần phê duyệt',
      isRead: false,                 // false = chưa đọc (hiển thị chấm đỏ)
      type: 'approval_needed',       // Loại thông báo (dùng cho icon)
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 2,
      userId: 8,                     // Gửi đến Phòng ĐT (id=8)
      message: '📝 Trưởng Bộ Môn đề xuất mở thêm 2 lớp Java - cần xem xét',
      isRead: false,
      type: 'proposal',
      createdAt: new Date(Date.now() - 7200000).toISOString(),
    },
    {
      id: 3,
      userId: 9,                     // Gửi đến Trưởng BM (id=9) - SV mới đăng ký lớp mình
      message: '🎓 Nguyễn Văn Sinh đã đăng ký lớp "Java - Nhóm 01"',
      isRead: false,
      type: 'enrollment',
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      id: 4,
      userId: 10,                    // Gửi đến GV Hoàng Thị Lan (id=10)
      message: '🎓 Nguyễn Văn Sinh đã đăng ký lớp bạn dạy: "Java - Nhóm 01"',
      isRead: false,
      type: 'enrollment',
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      id: 5,
      userId: 1,                     // Gửi đến Admin (id=1)
      message: '🎓 Sinh viên mới đăng ký: Nguyễn Văn Sinh → Java - Nhóm 01',
      isRead: false,
      type: 'enrollment',
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      id: 6,
      userId: 14,                    // Xác nhận cho SV Nguyễn Văn Sinh
      message: '✅ Đăng ký thành công lớp "Java - Nhóm 01"',
      isRead: false,
      type: 'enrollment_confirm',
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      id: 7,
      userId: 9,
      message: '🎓 Trần Minh Khoa đã đăng ký lớp "Java - Nhóm 01"',
      isRead: false,
      type: 'enrollment',
      createdAt: new Date(Date.now() - 1800000).toISOString(),
    },
    {
      id: 8,
      userId: 10,
      message: '📊 Nguyễn Văn Sinh đã nộp bài "Kiểm Tra Giữa Kỳ - Java" - Điểm: 8.5/10 (Đạt)',
      isRead: false,
      type: 'exam_submitted',
      createdAt: new Date(Date.now() - 900000).toISOString(),
    },
  ],

  // ==============================================================
  // BẢNG ANNOUNCEMENTS - Thông báo toàn trường
  // ==============================================================
  announcements: [

    {
      id: 1,
      title: '📅 Lịch đăng ký học phần Học kỳ 2 – 2024',
      content: 'Sinh viên đăng ký học phần HK2/2024 từ 15/01 – 20/01/2024. Hệ thống mở lúc 7:00. Hoàn thành học phí trước khi đăng ký.',
      type: 'schedule',
      targetRoles: ['student', 'lecturer'],
      isPinned: true,
      createdBy: 8,
      createdAt: new Date(Date.now() - 2*86400000).toISOString(),
    },
    {
      id: 2,
      title: '⚠️ Bảo trì hệ thống – Chủ nhật 21/01/2024',
      content: 'UniLMS tạm ngừng 2:00–6:00 sáng Chủ nhật 21/01/2024. Sinh viên hoàn thành đăng ký trước thời gian trên.',
      type: 'urgent',
      targetRoles: null,
      isPinned: true,
      createdBy: 1,
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 3,
      title: '🎓 Lễ tốt nghiệp đợt 1/2024',
      content: 'Tổ chức ngày 15/02/2024 tại Hội trường A. Sinh viên đủ điều kiện đăng ký tại Phòng Đào Tạo trước 01/02/2024.',
      type: 'event',
      targetRoles: ['student'],
      isPinned: false,
      createdBy: 8,
      createdAt: new Date(Date.now() - 3*86400000).toISOString(),
    },
    {
      id: 4,
      title: '📝 Lịch thi cuối kỳ HK1/2024',
      content: 'Thi từ 10/01 – 20/01/2024. Chi tiết xem trong mục Bảng điểm → Lịch thi. Sinh viên mang theo thẻ sinh viên.',
      type: 'exam',
      targetRoles: ['student', 'lecturer'],
      isPinned: false,
      createdBy: 8,
      createdAt: new Date(Date.now() - 4*86400000).toISOString(),
    },
    {
      id: 5,
      title: '📚 Hội thảo Kỹ năng Lập trình Thực chiến 2024',
      content: '14:00 ngày 25/01/2024 tại Lab 201. Miễn phí, có chứng chỉ. Đăng ký tại Văn phòng Khoa CNTT.',
      type: 'event',
      targetRoles: ['student', 'lecturer'],
      isPinned: false,
      createdBy: 9,
      createdAt: new Date(Date.now() - 5*86400000).toISOString(),
    },
    {
      id: 6,
      title: '💰 Học bổng Khuyến khích Học tập HK1/2024',
      content: 'Điều kiện: GPA ≥ 3.2/4.0, không có môn F. Nộp hồ sơ trước 31/01/2024 tại Phòng B205.',
      type: 'general',
      targetRoles: ['student'],
      isPinned: false,
      createdBy: 1,
      createdAt: new Date(Date.now() - 6*86400000).toISOString(),
    },
  
  ],
};

// ================================================================
// HELPER FUNCTIONS - Hàm tiện ích cho localStorage
// ================================================================

/**
 * loadData() - Tải dữ liệu từ localStorage
 * Nếu chưa có (lần đầu chạy) → dùng initialData
 * Nếu đã có → dùng dữ liệu đã lưu (có thay đổi của user)
 */
export function loadData() {
  try {
    const saved = localStorage.getItem('unilms_data');
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.warn('Không đọc được localStorage, dùng dữ liệu mặc định');
  }
  // Deep clone initialData để tránh mutation
  return JSON.parse(JSON.stringify(initialData));
}

/**
 * saveData(data) - Lưu dữ liệu vào localStorage
 * Được gọi tự động mỗi khi state thay đổi (trong AppContext)
 */
export function saveData(data) {
  try {
    localStorage.setItem('unilms_data', JSON.stringify(data));
  } catch (e) {
    console.error('Không lưu được vào localStorage:', e);
  }
}

/**
 * resetData() - Xóa dữ liệu đã lưu, khôi phục về mặc định
 * Dùng nút "Reset dữ liệu demo" trên trang Login
 */
export function resetData() {
  localStorage.removeItem('unilms_data');
  return JSON.parse(JSON.stringify(initialData));
}


// ================================================================
// GPA & GRADE HELPERS
// ================================================================

/**
 * GPA_SCALE - Quy đổi điểm 10 → thang chữ + thang 4.0
 * Theo Thông tư 17/2021/TT-BGDĐT
 */
export const GPA_SCALE = [
  { min: 9.0, letter: 'A+', gpa4: 4.0, label: 'Xuất sắc',      color: 'text-emerald-600' },
  { min: 8.5, letter: 'A',  gpa4: 4.0, label: 'Xuất sắc',      color: 'text-emerald-600' },
  { min: 8.0, letter: 'B+', gpa4: 3.5, label: 'Giỏi',          color: 'text-blue-600' },
  { min: 7.0, letter: 'B',  gpa4: 3.0, label: 'Khá',           color: 'text-blue-600' },
  { min: 6.5, letter: 'C+', gpa4: 2.5, label: 'Trung bình khá', color: 'text-amber-600' },
  { min: 5.5, letter: 'C',  gpa4: 2.0, label: 'Trung bình',    color: 'text-amber-600' },
  { min: 5.0, letter: 'D+', gpa4: 1.5, label: 'Trung bình yếu', color: 'text-orange-600' },
  { min: 4.0, letter: 'D',  gpa4: 1.0, label: 'Yếu',           color: 'text-red-500' },
  { min: 0,   letter: 'F',  gpa4: 0.0, label: 'Không đạt',     color: 'text-red-700' },
];

/** Chuyển điểm 10 → { letter, gpa4, label, color } */
export function scoreToGrade(score) {
  return GPA_SCALE.find(g => score >= g.min) || GPA_SCALE[GPA_SCALE.length - 1];
}

/** Tính GPA tích lũy thang 4.0 theo tín chỉ */
export function calcGPA(courses) {
  if (!courses.length) return { gpa4: 0, total: 0, passed: 0, failed: 0 };
  let weighted = 0, total = 0, passed = 0, failed = 0;
  courses.forEach(({ score, credits }) => {
    const { gpa4 } = scoreToGrade(score);
    weighted += gpa4 * credits;
    total += credits;
    if (score >= 5) passed += credits; else failed += credits;
  });
  return {
    gpa4: parseFloat((weighted / total).toFixed(2)),
    total, passed, failed,
  };
}
