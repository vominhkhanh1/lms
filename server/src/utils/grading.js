// Quy đổi điểm hệ 10 → điểm chữ → điểm hệ 4 — LẤY ĐÚNG theo thang điểm đã có
// sẵn trong src/data/database.js (GPA_SCALE, theo Thông tư 17/2021/TT-BGDĐT)
// để bảng điểm backend khớp 100% với cách tính phía frontend cũ, không tạo
// ra 2 thang điểm khác nhau trong cùng 1 hệ thống.
const SCALE = [
  { min: 9.0, letter: 'A+', gpa: 4.0 },
  { min: 8.5, letter: 'A', gpa: 4.0 },
  { min: 8.0, letter: 'B+', gpa: 3.5 },
  { min: 7.0, letter: 'B', gpa: 3.0 },
  { min: 6.5, letter: 'C+', gpa: 2.5 },
  { min: 5.5, letter: 'C', gpa: 2.0 },
  { min: 5.0, letter: 'D+', gpa: 1.5 },
  { min: 4.0, letter: 'D', gpa: 1.0 },
  { min: -Infinity, letter: 'F', gpa: 0.0 },
];

export function scoreToGrade(score10) {
  if (score10 == null || Number.isNaN(Number(score10))) return { letter: null, gpa: null };
  const s = Number(score10);
  const row = SCALE.find((r) => s >= r.min);
  return { letter: row.letter, gpa: row.gpa };
}

// Điểm tổng kết = quá trình*w1 + giữa kỳ*w2 + cuối kỳ*w3 (trọng số lấy từ class_sections)
export function computeTotalScore({ process: p, midterm: m, final: f, processWeight, midtermWeight, finalWeight }) {
  if ([p, m, f].some((v) => v == null)) return null;
  const total = Number(p) * Number(processWeight) + Number(m) * Number(midtermWeight) + Number(f) * Number(finalWeight);
  return Math.round(total * 100) / 100;
}
