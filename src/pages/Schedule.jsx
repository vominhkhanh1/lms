// ============================================================
// Schedule.jsx - Lịch Học Theo Tuần (TÍNH NĂNG MỚI)
// ============================================================
// Hiển thị lịch học dạng bảng tuần (7 cột × các slot giờ)
// Chỉ dành cho Sinh viên và Giảng viên
// Tự động tính từ classes đã đăng ký
// ============================================================

import { useMemo, useState } from 'react';
import { Calendar, Clock, MapPin, BookOpen, User, ChevronLeft, ChevronRight } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { PageHeader, EmptyState } from '../components/ui';

// ── Cấu hình thời khóa biểu ────────────────────────────────
const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
const DAY_SHORTS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

// Các ca học trong ngày
const TIME_SLOTS = [
  { id: 1, label: 'Ca 1',  time: '07:00 – 09:30', periods: '1–4' },
  { id: 2, label: 'Ca 2',  time: '09:30 – 12:00', periods: '5–8' },
  { id: 3, label: 'Ca 3',  time: '12:30 – 15:00', periods: '9–12' },
  { id: 4, label: 'Ca 4',  time: '15:00 – 17:30', periods: '13–16' },
  { id: 5, label: 'Ca 5',  time: '17:30 – 20:00', periods: '17–20' },
];

// Màu cho từng môn (xoay vòng)
const SUBJECT_COLORS = [
  { bg: 'bg-blue-100',   text: 'text-blue-800',   border: 'border-blue-300'   },
  { bg: 'bg-green-100',  text: 'text-green-800',  border: 'border-green-300'  },
  { bg: 'bg-purple-100', text: 'text-purple-800', border: 'border-purple-300' },
  { bg: 'bg-amber-100',  text: 'text-amber-800',  border: 'border-amber-300'  },
  { bg: 'bg-pink-100',   text: 'text-pink-800',   border: 'border-pink-300'   },
  { bg: 'bg-teal-100',   text: 'text-teal-800',   border: 'border-teal-300'   },
];

/**
 * parseSchedule - Phân tích chuỗi lịch học thành mảng dayIndex
 * Ví dụ: "Thứ 2 & 4 | 07:30 - 09:30" → { days: [0, 2], slotId: 1 }
 * Quy ước index: 0=Thứ2, 1=Thứ3, ..., 5=Thứ7, 6=CN
 */
function parseSchedule(scheduleStr) {
  if (!scheduleStr) return { days: [], slotId: 1 };

  const dayMap = {
    '2': 0, '3': 1, '4': 2, '5': 3, '6': 4, '7': 5, 'cn': 6,
    'hai': 0, 'ba': 1, 'tư': 2, 'tu': 2, 'năm': 3, 'nam': 3, 'sáu': 4, 'sau': 4,
  };

  const str = scheduleStr.toLowerCase();
  const days = [];

  // Tìm số ngày trong chuỗi (Thứ 2, Thứ 4, ...)
  const dayMatches = str.match(/thứ\s*(\d|hai|ba|tư|tu|năm|nam|sáu|sau|cn)/gi) || [];
  dayMatches.forEach(m => {
    const key = m.replace(/thứ\s*/i, '').trim().toLowerCase();
    if (dayMap[key] !== undefined) days.push(dayMap[key]);
  });

  // Tìm slot theo giờ bắt đầu
  let slotId = 1;
  const timeMatch = str.match(/(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    const hour = parseInt(timeMatch[1]);
    if (hour < 9)       slotId = 1;
    else if (hour < 12) slotId = 2;
    else if (hour < 15) slotId = 3;
    else if (hour < 17) slotId = 4;
    else                slotId = 5;
  }

  return { days, slotId };
}

// ── CELL COMPONENT - Ô môn học trong bảng ──────────────────
function ClassCell({ classInfo, subject, lecturer, colorIndex }) {
  const color = SUBJECT_COLORS[colorIndex % SUBJECT_COLORS.length];
  return (
    <div className={`${color.bg} ${color.border} border rounded-lg p-2 text-xs h-full`}>
      <p className={`font-bold ${color.text} leading-tight mb-1 line-clamp-2`}>{subject?.name}</p>
      <p className="text-slate-500 leading-tight truncate">{classInfo.name}</p>
      {classInfo.room && (
        <div className={`flex items-center gap-1 mt-1 ${color.text} opacity-80`}>
          <MapPin size={9}/><span>{classInfo.room}</span>
        </div>
      )}
      {lecturer && (
        <div className="flex items-center gap-1 mt-0.5 text-slate-500">
          <User size={9}/><span className="truncate">{lecturer.fullName.split(' ').slice(-2).join(' ')}</span>
        </div>
      )}
    </div>
  );
}

// ── MAIN PAGE ─────────────────────────────────────────────────
export default function Schedule() {
  const { db } = useData();
  const { currentUser } = useAuth();
  const [viewMode, setViewMode] = useState('week'); // 'week' | 'list'

  const isStudent = currentUser?.role === 'student';
  const isLecturer = currentUser?.role === 'lecturer';

  // Lấy danh sách lớp liên quan đến người dùng
  const myClasses = useMemo(() => {
    if (isStudent) {
      const enrolledIds = db.enrollments
        .filter(e => e.studentId === currentUser.id && e.status === 'enrolled')
        .map(e => e.classId);
      return db.classes.filter(c => enrolledIds.includes(c.id));
    }
    if (isLecturer) {
      return db.classes.filter(c => c.lecturerId === currentUser.id);
    }
    return [];
  }, [db.classes, db.enrollments, currentUser]);

  // Parse lịch học cho từng lớp
  const scheduleData = useMemo(() => {
    // Tạo map [dayIndex][slotId] = classInfo
    const grid = {};
    DAYS.forEach((_, di) => {
      grid[di] = {};
      TIME_SLOTS.forEach(slot => { grid[di][slot.id] = null; });
    });

    myClasses.forEach((cls, colorIdx) => {
      const { days, slotId } = parseSchedule(cls.schedule);
      const subject = db.subjects.find(s => s.id === cls.subjectId);
      const lecturer = db.users.find(u => u.id === cls.lecturerId);
      days.forEach(dayIdx => {
        if (grid[dayIdx] && !grid[dayIdx][slotId]) {
          grid[dayIdx][slotId] = { cls, subject, lecturer, colorIdx };
        }
      });
    });

    return grid;
  }, [myClasses, db.subjects, db.users]);

  // Ngày hiện tại trong tuần
  const today = new Date();
  const dayOfWeek = today.getDay(); // 0=CN, 1=T2...
  const currentDayIdx = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  if (myClasses.length === 0) {
    return (
      <div>
        <PageHeader title="Lịch Học" subtitle="Thời khóa biểu cá nhân" />
        <div className="card">
          <EmptyState icon="📅" title="Chưa có lịch học"
            description={isStudent ? 'Đăng ký học phần để có lịch học' : 'Chưa được phân công lớp dạy'}
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Lịch Học" subtitle={`Thời khóa biểu – ${myClasses.length} lớp học`}>
        {/* Toggle view */}
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
          <button onClick={() => setViewMode('week')}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${viewMode==='week' ? 'bg-white shadow text-primary-600' : 'text-slate-500'}`}>
            Theo tuần
          </button>
          <button onClick={() => setViewMode('list')}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${viewMode==='list' ? 'bg-white shadow text-primary-600' : 'text-slate-500'}`}>
            Danh sách
          </button>
        </div>
      </PageHeader>

      {/* Chú thích môn học */}
      <div className="flex flex-wrap gap-2 mb-4">
        {myClasses.map((cls, i) => {
          const color = SUBJECT_COLORS[i % SUBJECT_COLORS.length];
          const sub = db.subjects.find(s => s.id === cls.subjectId);
          return (
            <div key={cls.id} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${color.bg} ${color.border}`}>
              <div className={`w-2.5 h-2.5 rounded-full ${color.bg.replace('100','500')}`}/>
              <span className={`text-xs font-medium ${color.text}`}>{sub?.name} – {cls.name}</span>
            </div>
          );
        })}
      </div>

      {/* ── VIEW: TUẦN ─────────────────────────────────────── */}
      {viewMode === 'week' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead>
                <tr className="bg-slate-50 border-b-2 border-slate-200">
                  <th className="px-3 py-3 text-left text-xs font-semibold text-slate-500 w-28">Ca học</th>
                  {DAYS.map((day, i) => (
                    <th key={day} className={`px-2 py-3 text-center text-xs font-semibold ${i === currentDayIdx ? 'text-primary-600 bg-primary-50' : 'text-slate-500'}`}>
                      <div className={`font-bold ${i === currentDayIdx ? 'text-primary-700' : ''}`}>{day}</div>
                      {i === currentDayIdx && (
                        <div className="text-[10px] text-primary-500 font-normal">Hôm nay</div>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TIME_SLOTS.map(slot => (
                  <tr key={slot.id} className="border-b border-slate-100">
                    {/* Cột thời gian */}
                    <td className="px-3 py-2 bg-slate-50 border-r border-slate-200">
                      <p className="font-semibold text-slate-700 text-xs">{slot.label}</p>
                      <p className="text-slate-400 text-[10px]">{slot.time}</p>
                      <p className="text-slate-300 text-[10px]">Tiết {slot.periods}</p>
                    </td>
                    {/* Ô từng ngày */}
                    {DAYS.map((_, dayIdx) => {
                      const cell = scheduleData[dayIdx]?.[slot.id];
                      return (
                        <td key={dayIdx}
                          className={`px-1.5 py-1.5 align-top ${dayIdx === currentDayIdx ? 'bg-primary-50/30' : ''}`}
                          style={{ minHeight: '80px', height: '80px' }}>
                          {cell ? (
                            <ClassCell
                              classInfo={cell.cls}
                              subject={cell.subject}
                              lecturer={cell.lecturer}
                              colorIndex={cell.colorIdx}
                            />
                          ) : (
                            <div className="h-full min-h-[72px] flex items-center justify-center">
                              <span className="text-slate-200 text-lg">–</span>
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── VIEW: DANH SÁCH ─────────────────────────────────── */}
      {viewMode === 'list' && (
        <div className="space-y-3">
          {DAYS.map((day, dayIdx) => {
            const dayClasses = [];
            TIME_SLOTS.forEach(slot => {
              const cell = scheduleData[dayIdx]?.[slot.id];
              if (cell) dayClasses.push({ slot, ...cell });
            });
            if (dayClasses.length === 0) return null;

            return (
              <div key={day} className={`card ${dayIdx === currentDayIdx ? 'ring-2 ring-primary-400' : ''}`}>
                <div className="flex items-center gap-3 mb-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                    dayIdx === currentDayIdx ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {DAY_SHORTS[dayIdx]}
                  </div>
                  <div>
                    <p className={`font-bold ${dayIdx === currentDayIdx ? 'text-primary-700' : 'text-slate-800'}`}>{day}</p>
                    {dayIdx === currentDayIdx && <p className="text-xs text-primary-500">Hôm nay</p>}
                  </div>
                </div>
                <div className="space-y-2 pl-13">
                  {dayClasses.map(({ slot, cls, subject, lecturer, colorIdx }) => {
                    const color = SUBJECT_COLORS[colorIdx % SUBJECT_COLORS.length];
                    return (
                      <div key={cls.id} className={`flex items-center gap-3 p-3 rounded-xl border ${color.bg} ${color.border}`}>
                        <div className={`text-center w-16 flex-shrink-0 ${color.text}`}>
                          <p className="text-xs font-bold">{slot.label}</p>
                          <p className="text-[10px] opacity-70">{slot.time.split('–')[0].trim()}</p>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`font-bold text-sm ${color.text}`}>{subject?.name}</p>
                          <p className="text-slate-500 text-xs">{cls.name}</p>
                        </div>
                        <div className="text-right flex-shrink-0 text-xs text-slate-500 space-y-0.5">
                          {cls.room && <div className="flex items-center gap-1 justify-end"><MapPin size={10}/>{cls.room}</div>}
                          {lecturer && <div className="flex items-center gap-1 justify-end"><User size={10}/>{lecturer.fullName.split(' ').pop()}</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
