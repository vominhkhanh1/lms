import { Router } from 'express';
import { pool } from '../config/db.js';
import { ah } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { scoreToGrade, computeTotalScore } from '../utils/grading.js';
import { notifyUsers } from '../utils/notify.js';

const router = Router();

// #146,149,150,151 Nhập điểm (quá trình/giữa kỳ/cuối kỳ) cho 1 SV trong 1 lớp học phần
router.put('/:classSectionId/students/:studentId', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  const { classSectionId, studentId } = req.params;
  const { processScore, midtermScore, finalScore } = req.body;

  const [[cls]] = await pool.query('SELECT process_weight, midterm_weight, final_weight FROM class_sections WHERE id = ?', [classSectionId]);
  if (!cls) throw new ApiError(404, 'Không tìm thấy lớp học phần');

  const total = computeTotalScore({
    process: processScore, midterm: midtermScore, final: finalScore,
    processWeight: cls.process_weight, midtermWeight: cls.midterm_weight, finalWeight: cls.final_weight,
  });
  const { letter, gpa } = scoreToGrade(total);
  const status = total == null ? 'in_progress' : (total >= 4 ? 'pass' : 'fail');

  await pool.query(
    `INSERT INTO course_grades (student_id, class_section_id, process_score, midterm_score, final_score, total_score, letter_grade, gpa4_point, status, updated_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE process_score=VALUES(process_score), midterm_score=VALUES(midterm_score),
       final_score=VALUES(final_score), total_score=VALUES(total_score), letter_grade=VALUES(letter_grade),
       gpa4_point=VALUES(gpa4_point), status=VALUES(status), updated_by=VALUES(updated_by)`,
    [studentId, classSectionId, processScore ?? null, midtermScore ?? null, finalScore ?? null, total, letter, gpa, status, req.user.id]
  );
  res.json({ success: true, totalScore: total, letterGrade: letter, gpa4Point: gpa, status });
}));

// #147 Import điểm Excel/CSV — nhận mảng đã parse sẵn ở client (papaparse/SheetJS)
router.post('/:classSectionId/import', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  const { classSectionId } = req.params;
  const { rows } = req.body; // [{studentId, processScore, midtermScore, finalScore}]
  if (!Array.isArray(rows)) throw new ApiError(400, 'Dữ liệu import không hợp lệ');
  const [[cls]] = await pool.query('SELECT process_weight, midterm_weight, final_weight FROM class_sections WHERE id = ?', [classSectionId]);

  let updated = 0;
  for (const r of rows) {
    const total = computeTotalScore({
      process: r.processScore, midterm: r.midtermScore, final: r.finalScore,
      processWeight: cls.process_weight, midtermWeight: cls.midterm_weight, finalWeight: cls.final_weight,
    });
    const { letter, gpa } = scoreToGrade(total);
    const status = total == null ? 'in_progress' : (total >= 4 ? 'pass' : 'fail');
    await pool.query(
      `INSERT INTO course_grades (student_id, class_section_id, process_score, midterm_score, final_score, total_score, letter_grade, gpa4_point, status, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE process_score=VALUES(process_score), midterm_score=VALUES(midterm_score),
         final_score=VALUES(final_score), total_score=VALUES(total_score), letter_grade=VALUES(letter_grade),
         gpa4_point=VALUES(gpa4_point), status=VALUES(status), updated_by=VALUES(updated_by)`,
      [r.studentId, classSectionId, r.processScore ?? null, r.midtermScore ?? null, r.finalScore ?? null, total, letter, gpa, status, req.user.id]
    );
    updated++;
  }
  res.json({ success: true, updated });
}));

// #148 Export điểm — trả CSV thật (xlsx nhị phân cần cài thêm 'exceljs', xem TRACKING_168.md)
router.get('/:classSectionId/export', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.full_name, sp.student_code, cg.process_score, cg.midterm_score, cg.final_score, cg.total_score, cg.letter_grade
     FROM course_grades cg JOIN users u ON u.id = cg.student_id
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE cg.class_section_id = ? ORDER BY u.full_name`,
    [req.params.classSectionId]
  );
  const header = 'Họ tên,Mã SV,Quá trình,Giữa kỳ,Cuối kỳ,Tổng kết,Xếp loại';
  const lines = rows.map((r) => [r.full_name, r.student_code, r.process_score, r.midterm_score, r.final_score, r.total_score, r.letter_grade].join(','));
  const csv = '\uFEFF' + [header, ...lines].join('\n'); // BOM để Excel hiển thị đúng tiếng Việt
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="bang_diem.csv"');
  res.send(csv);
}));

// #154 Bảng điểm học kỳ / #155 toàn khóa — query, không cần bảng riêng
router.get('/transcript/:studentId', requireAuth, ah(async (req, res) => {
  const { semester } = req.query;
  let sql = `
    SELECT cg.*, s.code AS subject_code, s.name AS subject_name, s.credits, cs.semester
    FROM course_grades cg
    JOIN class_sections cs ON cs.id = cg.class_section_id
    JOIN subjects s ON s.id = cs.subject_id
    WHERE cg.student_id = ? AND cg.is_published = 1`;
  const params = [req.params.studentId];
  if (semester) { sql += ' AND cs.semester = ?'; params.push(semester); }
  sql += ' ORDER BY cs.semester, s.code';
  const [rows] = await pool.query(sql, params);

  const gradedRows = rows.filter((r) => r.total_score != null);
  const totalCreditsCounted = gradedRows.reduce((sum, r) => sum + r.credits, 0);
  const cumulativeGpa = totalCreditsCounted
    ? Math.round((gradedRows.reduce((sum, r) => sum + r.gpa4_point * r.credits, 0) / totalCreditsCounted) * 100) / 100
    : null;

  res.json({ success: true, rows, cumulativeGpa, totalCredits: totalCreditsCounted });
}));

// Công bố điểm 1 lớp (SV chỉ thấy sau khi GV bấm công bố)
router.post('/:classSectionId/publish', requireAuth, requireRole('lecturer', 'training'), ah(async (req, res) => {
  await pool.query('UPDATE course_grades SET is_published = 1 WHERE class_section_id = ?', [req.params.classSectionId]);
  const [students] = await pool.query('SELECT student_id FROM course_grades WHERE class_section_id = ?', [req.params.classSectionId]);
  await notifyUsers(students.map((s) => s.student_id), '📊 Điểm tổng kết môn học đã được công bố, hãy kiểm tra bảng điểm', 'grade_published');
  res.json({ success: true });
}));

export default router;
