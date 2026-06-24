import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// #163 Dashboard toàn trường
router.get('/overview', requireAuth, requireRole('admin', 'principal', 'hr', 'training'), ah(async (req, res) => {
  const [[u]] = await pool.query("SELECT COUNT(*) AS cnt FROM users WHERE status = 'active'");
  const [[s]] = await pool.query("SELECT COUNT(*) AS cnt FROM users WHERE role = 'student' AND status = 'active'");
  const [[l]] = await pool.query("SELECT COUNT(*) AS cnt FROM users WHERE role = 'lecturer' AND status = 'active'");
  const [[subj]] = await pool.query("SELECT COUNT(*) AS cnt FROM subjects WHERE status = 'approved'");
  const [[cls]] = await pool.query("SELECT COUNT(*) AS cnt FROM class_sections WHERE status IN ('open','full','in_progress')");
  const [[enr]] = await pool.query("SELECT COUNT(*) AS cnt FROM enrollments WHERE status = 'enrolled'");
  res.json({
    success: true,
    overview: {
      totalUsers: u.cnt, totalStudents: s.cnt, totalLecturers: l.cnt,
      totalSubjects: subj.cnt, activeClassSections: cls.cnt, totalEnrollments: enr.cnt,
    },
  });
}));

// #165 Thống kê sinh viên (theo ngành / trạng thái)
router.get('/students', requireAuth, requireRole('admin', 'hr', 'training', 'principal'), ah(async (req, res) => {
  const [byStatus] = await pool.query('SELECT enrollment_status, COUNT(*) AS cnt FROM student_profiles GROUP BY enrollment_status');
  const [byMajor] = await pool.query(
    `SELECT m.name AS major, COUNT(*) AS cnt FROM student_profiles sp
     JOIN student_cohorts c ON c.id = sp.cohort_id JOIN majors m ON m.id = c.major_id
     GROUP BY m.name`
  );
  res.json({ success: true, byStatus, byMajor });
}));

// #166 Thống kê giảng viên (theo khoa, theo giờ dạy)
router.get('/lecturers', requireAuth, requireRole('admin', 'hr', 'principal'), ah(async (req, res) => {
  const [byDept] = await pool.query(
    `SELECT d.name AS department, COUNT(*) AS cnt FROM lecturer_profiles lp
     LEFT JOIN divisions dv ON dv.id = lp.division_id LEFT JOIN departments d ON d.id = dv.department_id
     GROUP BY d.name`
  );
  const [topHours] = await pool.query(
    `SELECT u.full_name, SUM(t.hours) AS totalHours FROM teaching_hours_log t
     JOIN users u ON u.id = t.lecturer_id GROUP BY u.id, u.full_name ORDER BY totalHours DESC LIMIT 10`
  );
  res.json({ success: true, byDept, topHours });
}));

// #167 Tỷ lệ tốt nghiệp — CẦN dữ liệu trạng thái 'graduated' trong student_profiles
router.get('/graduation-rate', requireAuth, requireRole('admin', 'principal', 'training'), ah(async (req, res) => {
  const [[total]] = await pool.query('SELECT COUNT(*) AS cnt FROM student_profiles');
  const [[graduated]] = await pool.query("SELECT COUNT(*) AS cnt FROM student_profiles WHERE enrollment_status = 'graduated'");
  const rate = total.cnt ? Math.round((graduated.cnt / total.cnt) * 10000) / 100 : 0;
  res.json({ success: true, total: total.cnt, graduated: graduated.cnt, ratePercent: rate });
}));

// #168 Báo cáo KPI đào tạo (tỉ lệ đạt/không đạt theo môn)
router.get('/training-kpi', requireAuth, requireRole('admin', 'training', 'principal'), ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT s.code, s.name,
            SUM(CASE WHEN cg.status = 'pass' THEN 1 ELSE 0 END) AS passCount,
            SUM(CASE WHEN cg.status = 'fail' THEN 1 ELSE 0 END) AS failCount,
            COUNT(*) AS total
     FROM course_grades cg
     JOIN class_sections cs ON cs.id = cg.class_section_id
     JOIN subjects s ON s.id = cs.subject_id
     WHERE cg.status IN ('pass','fail')
     GROUP BY s.id, s.code, s.name`
  );
  res.json({ success: true, kpiBySubject: rows });
}));

// #62-65 Thống kê cấp Khoa
router.get('/department/:departmentId', requireAuth, requireRole('depthead', 'admin', 'training'), ah(async (req, res) => {
  const { departmentId } = req.params;
  const [[students]] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM student_profiles sp JOIN student_cohorts c ON c.id = sp.cohort_id
     JOIN majors m ON m.id = c.major_id WHERE m.department_id = ?`,
    [departmentId]
  );
  const [[lecturers]] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM lecturer_profiles lp JOIN divisions d ON d.id = lp.division_id WHERE d.department_id = ?`,
    [departmentId]
  );
  const [[subjects]] = await pool.query('SELECT COUNT(*) AS cnt FROM subjects WHERE department_id = ?', [departmentId]);
  res.json({ success: true, students: students.cnt, lecturers: lecturers.cnt, subjects: subjects.cnt });
}));

export default router;
