// ============================================================
// STUDENT PAGES
// ClassRegistration: đăng ký học phần với tranh slot
// MyClasses: lớp đã đăng ký + xem bài giảng
// ExamPage: thi với anti-cheat (block tab)
// Grades: bảng điểm với pass/fail
// ============================================================

import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  BookOpen, Clock, Users, CheckCircle, XCircle,
  AlertTriangle, Award, BarChart2, ChevronRight,
  Play, FileText, ArrowLeft, X, Eye, Shield,
  BookMarked, Star, TrendingUp, Calendar, Printer
} from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import {
  Modal, StatusBadge, showToast, PageHeader,
  StatCard, EmptyState, Avatar, ProgressBar,
} from '../../components/ui';

// ============================================================
// CLASS REGISTRATION - Đăng ký học phần
// QUAN TRỌNG: Xử lý "tranh nhau đăng ký" (Race Condition)
// ============================================================
export function ClassRegistration() {
  const { db, enrollClass, unenrollClass } = useData();
  const { currentUser } = useAuth();

  const [searchSubject, setSearchSubject] = useState('');
  const [enrollingId, setEnrollingId] = useState(null); // chống double-click

  // Lớp sinh viên đã đăng ký
  const myEnrollments = db.enrollments.filter(
    e => e.studentId === currentUser.id && e.status === 'enrolled'
  );
  const enrolledClassIds = myEnrollments.map(e => e.classId);

  // Lọc lớp đang mở
  const availableClasses = useMemo(() => {
    const approvedSubjectIds = db.subjects.filter(s => s.status === 'approved').map(s => s.id);
    return db.classes.filter(c =>
      ['open', 'full'].includes(c.status) &&
      approvedSubjectIds.includes(c.subjectId)
    );
  }, [db.classes, db.subjects]);

  // Lọc theo tên môn học
  const filtered = useMemo(() => {
    if (!searchSubject.trim()) return availableClasses;
    const q = searchSubject.toLowerCase();
    return availableClasses.filter(c => {
      const sub = db.subjects.find(s => s.id === c.subjectId);
      return c.name.toLowerCase().includes(q) || sub?.name.toLowerCase().includes(q);
    });
  }, [availableClasses, searchSubject, db.subjects]);

  // Nhóm theo môn học
  const grouped = useMemo(() => {
    const map = {};
    filtered.forEach(c => {
      if (!map[c.subjectId]) map[c.subjectId] = [];
      map[c.subjectId].push(c);
    });
    return map;
  }, [filtered]);

  const getSubject = (id) => db.subjects.find(s => s.id === id);
  const getLecturerName = (id) => db.users.find(u => u.id === id)?.fullName || 'Chưa phân công';

  // Xử lý đăng ký
  const handleEnroll = async (classId) => {
    if (enrollingId) return; // chống double-click
    setEnrollingId(classId);

    const result = await enrollClass(classId, currentUser.id);
    setEnrollingId(null);

    if (result.success) {
      showToast(result.message, 'success');
    } else {
      showToast(result.message, 'error');
    }
  };

  const handleUnenroll = async (classId) => {
    const cls = db.classes.find(c => c.id === classId);
    if (window.confirm(`Hủy đăng ký lớp "${cls?.name}"?`)) {
      const result = await unenrollClass(classId, currentUser.id);
      if (result.success) showToast(`Đã hủy đăng ký lớp "${cls?.name}"`, 'warning');
      else showToast(result.message || 'Hủy đăng ký thất bại', 'error');
    }
  };

  const stats = {
    registered: myEnrollments.length,
    available: availableClasses.filter(c => c.status === 'open').length,
    full: availableClasses.filter(c => c.status === 'full').length,
  };

  return (
    <div>
      <PageHeader title="Đăng Ký Học Phần" subtitle="Chọn lớp học phù hợp với lịch của bạn">
      </PageHeader>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard icon={<CheckCircle size={20}/>} label="Đã đăng ký" value={stats.registered} color="green"/>
        <StatCard icon={<BookOpen size={20}/>} label="Lớp đang mở" value={stats.available} color="blue"/>
        <StatCard icon={<XCircle size={20}/>} label="Lớp đã đầy" value={stats.full} color="red"/>
      </div>

      {/* Tìm kiếm */}
      <div className="card mb-6">
        <div className="relative">
          <BookOpen size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
          <input className="form-input pl-9" placeholder="Tìm kiếm môn học, tên lớp..."
            value={searchSubject} onChange={e => setSearchSubject(e.target.value)}/>
        </div>
      </div>

      {Object.keys(grouped).length === 0 ? (
        <div className="card"><EmptyState icon="📚" title="Không có lớp nào phù hợp" /></div>
      ) : (
        Object.entries(grouped).map(([subjectId, classes]) => {
          const subject = getSubject(Number(subjectId));
          return (
            <div key={subjectId} className="card mb-4">
              {/* Subject header */}
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
                  <BookOpen size={20} className="text-primary-600"/>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800">{subject?.name}</h3>
                  <p className="text-sm text-slate-500">{subject?.code} • {subject?.credits} tín chỉ</p>
                </div>
              </div>

              {/* Classes grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {classes.map(cls => {
                  const isEnrolled = enrolledClassIds.includes(cls.id);
                  const isFull = cls.status === 'full' || cls.enrolled >= cls.capacity;
                  const slotsLeft = cls.capacity - cls.enrolled;
                  const isLoading = enrollingId === cls.id;

                  return (
                    <div key={cls.id} className={`border-2 rounded-xl p-4 transition-all ${
                      isEnrolled ? 'border-green-300 bg-green-50' :
                      isFull ? 'border-red-200 bg-red-50/30 opacity-70' :
                      'border-slate-200 hover:border-primary-300 hover:shadow-sm'
                    }`}>
                      <div className="flex items-start justify-between mb-3">
                        <p className="font-semibold text-slate-800">{cls.name}</p>
                        {isEnrolled ? (
                          <span className="badge badge-green">✓ Đã ĐK</span>
                        ) : isFull ? (
                          <span className="badge badge-red">Đã đầy</span>
                        ) : (
                          <span className="badge badge-blue">{slotsLeft} slot</span>
                        )}
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-500 mb-3">
                        <div className="flex items-center gap-2">
                          <span>👨‍🏫</span>
                          <span>{getLecturerName(cls.lecturerId)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span>📅</span><span>{cls.schedule}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span>🚪</span><span>{cls.room || 'Chưa xếp phòng'}</span>
                        </div>
                      </div>

                      {/* Thanh sĩ số */}
                      <div className="mb-3">
                        <div className="flex justify-between text-xs text-slate-500 mb-1">
                          <span>Sĩ số</span>
                          <span className="font-medium">{cls.enrolled}/{cls.capacity}</span>
                        </div>
                        <div className="h-1.5 bg-slate-200 rounded-full">
                          <div className={`h-1.5 rounded-full transition-all ${cls.enrolled/cls.capacity >= 0.9 ? 'bg-red-500' : cls.enrolled/cls.capacity >= 0.7 ? 'bg-amber-500' : 'bg-green-500'}`}
                            style={{ width: `${Math.min(100,(cls.enrolled/cls.capacity)*100)}%` }}/>
                        </div>
                        {/* Cảnh báo slot ít */}
                        {slotsLeft <= 3 && !isEnrolled && !isFull && (
                          <p className="text-xs text-red-500 mt-1">⚠️ Còn {slotsLeft} chỗ trống!</p>
                        )}
                      </div>

                      {/* Nút đăng ký / hủy */}
                      {isEnrolled ? (
                        <button onClick={() => handleUnenroll(cls.id)} className="w-full btn-danger-sm justify-center">
                          <XCircle size={13}/> Hủy đăng ký
                        </button>
                      ) : (
                        <button
                          onClick={() => handleEnroll(cls.id)}
                          disabled={isFull || isLoading}
                          className={`w-full justify-center ${isFull ? 'btn-outline-sm opacity-50 cursor-not-allowed' : 'btn-primary-sm'}`}
                        >
                          {isLoading ? '⏳ Đang xử lý...' : isFull ? 'Lớp đã đầy' : <><CheckCircle size={13}/> Đăng ký</>}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

// ============================================================
// MY CLASSES - Lớp đã đăng ký + xem bài giảng
// ============================================================
export function StudentMyClasses() {
  const { db } = useData();
  const { currentUser } = useAuth();
  const [viewLesson, setViewLesson] = useState(null);
  const [viewExam, setViewExam] = useState(null); // → mở ExamPage

  const myEnrollments = db.enrollments.filter(e => e.studentId === currentUser.id && e.status === 'enrolled');
  const myClassIds = myEnrollments.map(e => e.classId);
  const myClasses = db.classes.filter(c => myClassIds.includes(c.id));

  const getSubjectName = (id) => db.subjects.find(s => s.id === id)?.name || '—';
  const getLecturerName = (id) => db.users.find(u => u.id === id)?.fullName || '—';

  if (viewExam) {
    return <ExamPage exam={viewExam} classInfo={db.classes.find(c => c.id === viewExam.classId)} onBack={() => setViewExam(null)} />;
  }

  if (viewLesson) {
    return <LessonViewer lesson={viewLesson} onBack={() => setViewLesson(null)} />;
  }

  return (
    <div>
      <PageHeader title="Lớp Học Của Tôi" subtitle={`Đã đăng ký ${myClasses.length} lớp`} />

      {myClasses.length === 0 ? (
        <div className="card"><EmptyState icon="📚" title="Chưa đăng ký lớp nào" description="Vào 'Đăng ký học phần' để chọn lớp học" /></div>
      ) : (
        <div className="space-y-4">
          {myClasses.map(cls => {
            const lessons = db.lessons.filter(l => l.classId === cls.id);
            const exams = db.exams.filter(e => e.classId === cls.id);
            const myGrades = db.grades.filter(g => g.studentId === currentUser.id && g.classId === cls.id);

            return (
              <div key={cls.id} className="card">
                {/* Header lớp */}
                <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 bg-gradient-to-br from-primary-500 to-primary-700 rounded-xl flex items-center justify-center shadow">
                      <BookMarked size={20} className="text-white"/>
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800">{cls.name}</h3>
                      <p className="text-sm text-slate-500">{getSubjectName(cls.subjectId)} • {getLecturerName(cls.lecturerId)}</p>
                    </div>
                  </div>
                  <div className="text-right text-sm text-slate-500">
                    <p>📅 {cls.schedule}</p>
                    <p>🚪 {cls.room}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Bài giảng */}
                  <div>
                    <h4 className="font-semibold text-slate-700 mb-2 flex items-center gap-2">
                      <BookOpen size={15} className="text-primary-600"/> Bài giảng ({lessons.length})
                    </h4>
                    {lessons.length === 0 ? (
                      <p className="text-slate-400 text-sm py-3 text-center">Chưa có bài giảng</p>
                    ) : (
                      <div className="space-y-1.5">
                        {lessons.map((lesson, i) => (
                          <button key={lesson.id} onClick={() => setViewLesson(lesson)}
                            className="w-full flex items-center gap-2 p-2.5 rounded-lg hover:bg-primary-50 hover:text-primary-700 text-slate-600 transition-colors text-left group">
                            <span className="w-5 h-5 bg-slate-100 group-hover:bg-primary-100 rounded flex items-center justify-center text-xs font-bold">{i+1}</span>
                            <span className="text-sm flex-1 truncate">{lesson.title}</span>
                            <ChevronRight size={13} className="flex-shrink-0 opacity-50"/>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Bài kiểm tra */}
                  <div>
                    <h4 className="font-semibold text-slate-700 mb-2 flex items-center gap-2">
                      <FileText size={15} className="text-amber-600"/> Kiểm tra ({exams.length})
                    </h4>
                    {exams.length === 0 ? (
                      <p className="text-slate-400 text-sm py-3 text-center">Chưa có bài kiểm tra</p>
                    ) : (
                      <div className="space-y-1.5">
                        {exams.map(exam => {
                          const now = new Date();
                          const start = new Date(exam.startTime);
                          const end = new Date(exam.endTime);
                          const isActive = now >= start && now <= end;
                          const isUpcoming = now < start;
                          const isEnded = now > end;
                          const myGrade = myGrades.find(g => g.examId === exam.id);
                          const hasAttempted = db.examAttempts.some(a => a.examId === exam.id && a.studentId === currentUser.id);

                          return (
                            <div key={exam.id} className={`flex items-center justify-between p-2.5 rounded-lg border ${isActive && !hasAttempted ? 'border-green-300 bg-green-50' : 'border-slate-200'}`}>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-slate-700 truncate">{exam.title}</p>
                                <p className="text-xs text-slate-400">{exam.duration} phút</p>
                              </div>
                              {hasAttempted || myGrade ? (
                                <span className={`badge ml-2 ${myGrade?.status === 'pass' ? 'badge-green' : 'badge-red'}`}>
                                  {myGrade?.score}/10
                                </span>
                              ) : isActive ? (
                                <button onClick={() => setViewExam(exam)} className="btn-success-sm ml-2 flex-shrink-0">
                                  <Play size={12}/> Vào thi
                                </button>
                              ) : isUpcoming ? (
                                <span className="badge badge-yellow ml-2 flex-shrink-0">Chưa mở</span>
                              ) : (
                                <span className="badge badge-gray ml-2 flex-shrink-0">Đã đóng</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================
// LESSON VIEWER - Xem bài giảng
// ============================================================
function LessonViewer({ lesson, onBack }) {
  // Render markdown đơn giản
  const renderContent = (text) => {
    if (!text) return '';
    return text
      .replace(/^### (.+)$/gm, '<h3 class="text-lg font-bold text-slate-800 mt-4 mb-2">$1</h3>')
      .replace(/^## (.+)$/gm, '<h2 class="text-xl font-bold text-slate-800 mt-5 mb-2 border-b pb-2">$1</h2>')
      .replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold text-slate-900 mt-4 mb-3">$1</h1>')
      .replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold text-slate-900">$1</strong>')
      .replace(/`(.+?)`/g, '<code class="bg-slate-100 px-1.5 py-0.5 rounded text-sm font-mono text-primary-700">$1</code>')
      .replace(/```([\s\S]*?)```/g, '<pre class="bg-slate-900 text-green-400 p-4 rounded-xl overflow-x-auto my-3 text-sm font-mono">$1</pre>')
      .replace(/^- (.+)$/gm, '<li class="ml-4 text-slate-600 flex items-start gap-2"><span class="text-primary-500 mt-1">•</span><span>$1</span></li>')
      .replace(/\|(.+)\|/g, (m) => {
        const cells = m.split('|').filter(Boolean).map(c => `<td class="px-3 py-2 border border-slate-200 text-sm">${c.trim()}</td>`).join('');
        return `<tr>${cells}</tr>`;
      })
      .replace(/\n/g, '<br/>');
  };

  return (
    <div>
      <button onClick={onBack} className="btn-outline mb-4"><ArrowLeft size={15}/> Quay lại</button>
      <div className="card">
        <h1 className="text-2xl font-bold text-slate-800 mb-2">{lesson.title}</h1>
        <p className="text-sm text-slate-400 mb-6">📅 {new Date(lesson.createdAt).toLocaleDateString('vi-VN')}</p>
        <div className="prose max-w-none" dangerouslySetInnerHTML={{ __html: renderContent(lesson.content) }} />
        {lesson.fileUrl && (
          <div className="mt-6 pt-4 border-t border-slate-100">
            <a href={lesson.fileUrl} target="_blank" rel="noopener noreferrer" className="btn-outline">
              📎 Tài liệu đính kèm
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// EXAM PAGE - Trang thi với anti-cheat
// Block: Alt+Tab, thoát fullscreen → cảnh báo → auto nộp
// ============================================================
export function ExamPage({ exam, classInfo, onBack }) {
  const { db, submitExam, hasAttempted } = useData();
  const { currentUser } = useAuth();

  const questions = useMemo(() => {
    let qs = db.questions.filter(q => q.examId === exam.id);
    if (exam.shuffleQuestions) qs = [...qs].sort(() => Math.random() - 0.5);
    return qs;
  }, [db.questions, exam.id]);

  const [answers, setAnswers] = useState(Array(questions.length).fill(-1));
  const [timeLeft, setTimeLeft] = useState(exam.duration * 60);
  const [warnings, setWarnings] = useState(0);
  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [grade, setGrade] = useState(null);
  const [warningMsg, setWarningMsg] = useState('');
  const [currentQ, setCurrentQ] = useState(0);
  const MAX_WARNINGS = 3;
  const timerRef = useRef(null);
  const examRef = useRef(null);

  // Kiểm tra đã thi chưa
  const alreadyAttempted = hasAttempted(exam.id, currentUser.id);

  // Nộp bài
  const handleSubmit = useCallback(async (isAuto = false) => {
    if (submitted) return;
    clearInterval(timerRef.current);
    const timeSpent = exam.duration * 60 - timeLeft;
    const result = await submitExam(exam.id, currentUser.id, answers, timeSpent);
    setGrade({ ...result, timeSpent });
    setSubmitted(true);
    // Thoát fullscreen
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (isAuto) showToast('⚠️ Bài thi đã được nộp tự động do vi phạm quy định!', 'warning');
  }, [submitted, timeLeft, answers, exam, currentUser.id, submitExam]);

  // Bắt đầu thi
  const handleStart = () => {
    setStarted(true);
    // Yêu cầu fullscreen
    examRef.current?.requestFullscreen?.().catch(() => {});
    // Bắt đầu đếm ngược
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // ANTI-CHEAT: Bắt sự kiện mất focus (Alt+Tab, chuyển tab)
  useEffect(() => {
    if (!started || submitted) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        api.post(`/exams/${exam.id}/anti-cheat-log`, { eventType: 'tab_blur' });
        setWarnings(prev => {
          const next = prev + 1;
          if (next >= MAX_WARNINGS) {
            setWarningMsg(`🚨 Vi phạm lần ${next}/${MAX_WARNINGS}! Bài thi sẽ tự động nộp!`);
            setTimeout(() => handleSubmit(true), 2000);
          } else {
            setWarningMsg(`⚠️ Cảnh báo ${next}/${MAX_WARNINGS}: Không được chuyển tab hoặc thoát ra ngoài!`);
            setTimeout(() => setWarningMsg(''), 4000);
          }
          return next;
        });
      }
    };

    const handleBlur = () => {
      if (started && !submitted) {
        api.post(`/exams/${exam.id}/anti-cheat-log`, { eventType: 'fullscreen_exit' });
        setWarnings(prev => {
          const next = prev + 1;
          setWarningMsg(`⚠️ Cảnh báo ${next}/${MAX_WARNINGS}: Cửa sổ trình duyệt mất focus!`);
          if (next >= MAX_WARNINGS) {
            setTimeout(() => handleSubmit(true), 2000);
          } else {
            setTimeout(() => setWarningMsg(''), 3000);
          }
          return next;
        });
      }
    };

    // Chặn chuột phải và F12
    const handleContextMenu = (e) => {
      e.preventDefault();
      api.post(`/exams/${exam.id}/anti-cheat-log`, { eventType: 'right_click' });
    };
    const handleKeyDown = (e) => {
      if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && e.key === 'I') || (e.ctrlKey && e.key === 'u')) {
        e.preventDefault();
        api.post(`/exams/${exam.id}/anti-cheat-log`, { eventType: 'dev_tools' });
        setWarningMsg('⛔ Không được mở DevTools trong lúc thi!');
        setTimeout(() => setWarningMsg(''), 3000);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [started, submitted, handleSubmit]);

  // Cleanup timer
  useEffect(() => () => clearInterval(timerRef.current), []);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const getSubjectName = (id) => db.subjects.find(s => s.id === id)?.name || '—';
  const answered = answers.filter(a => a !== -1).length;

  // Đã thi rồi - hiển thị kết quả
  if (alreadyAttempted) {
    const myGrade = db.grades.find(g => g.examId === exam.id && g.studentId === currentUser.id);
    return (
      <div>
        <button onClick={onBack} className="btn-outline mb-4"><ArrowLeft size={15}/> Quay lại</button>
        <div className="card max-w-lg mx-auto text-center">
          <div className="text-6xl mb-4">{myGrade?.status === 'pass' ? '🏆' : '😔'}</div>
          <h2 className="text-2xl font-bold text-slate-800 mb-1">Bạn đã hoàn thành bài thi này</h2>
          <p className="text-slate-500 mb-6">{exam.title}</p>
          <div className="bg-slate-50 rounded-2xl p-6 mb-4">
            <p className="text-5xl font-bold mb-1" style={{ color: myGrade?.status==='pass' ? '#10b981' : '#ef4444' }}>
              {myGrade?.score}/10
            </p>
            <p className={`font-semibold text-lg ${myGrade?.status==='pass' ? 'text-green-600' : 'text-red-600'}`}>
              {myGrade?.status === 'pass' ? '✅ ĐẠT' : '❌ KHÔNG ĐẠT'}
            </p>
            <p className="text-slate-500 text-sm mt-2">
              Đúng {myGrade?.correctCount}/{myGrade?.totalQuestions} câu • Thời gian: {Math.floor((myGrade?.timeSpent||0)/60)} phút
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Màn hình kết quả sau khi nộp
  if (submitted && grade) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center">
          <div className="text-6xl mb-4">{grade.status === 'pass' ? '🎉' : '😔'}</div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">
            {grade.status === 'pass' ? 'Chúc mừng!' : 'Chưa đạt yêu cầu'}
          </h2>
          <p className="text-slate-500 mb-6">{exam.title}</p>

          <div className={`rounded-2xl p-6 mb-6 ${grade.status==='pass' ? 'bg-green-50' : 'bg-red-50'}`}>
            <p className="text-5xl font-bold mb-1" style={{ color: grade.status==='pass' ? '#10b981' : '#ef4444' }}>
              {grade.score}/10
            </p>
            <p className={`font-semibold text-lg ${grade.status==='pass' ? 'text-green-600' : 'text-red-600'}`}>
              {grade.status === 'pass' ? '✅ ĐẠT' : '❌ KHÔNG ĐẠT'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6 text-center">
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-2xl font-bold text-slate-800">{grade.correctCount}</p>
              <p className="text-xs text-slate-500">Câu đúng</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-2xl font-bold text-slate-800">{grade.totalQuestions - grade.correctCount}</p>
              <p className="text-xs text-slate-500">Câu sai</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-2xl font-bold text-slate-800">{Math.floor(grade.timeSpent/60)}'</p>
              <p className="text-xs text-slate-500">Thời gian</p>
            </div>
          </div>

          <button onClick={onBack} className="btn-primary w-full justify-center">
            Quay lại lớp học
          </button>
        </div>
      </div>
    );
  }

  // Màn hình chuẩn bị thi
  if (!started) {
    return (
      <div>
        <button onClick={onBack} className="btn-outline mb-4"><ArrowLeft size={15}/> Quay lại</button>
        <div className="card max-w-lg mx-auto">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <FileText size={32} className="text-primary-600"/>
            </div>
            <h2 className="text-2xl font-bold text-slate-800">{exam.title}</h2>
            <p className="text-slate-500">{classInfo?.name} • {getSubjectName(classInfo?.subjectId)}</p>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 space-y-2 mb-6 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Số câu hỏi:</span>
              <span className="font-semibold">{questions.length} câu</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Thời gian:</span>
              <span className="font-semibold">{exam.duration} phút</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Điểm đạt:</span>
              <span className="font-semibold">{exam.passingScore}/10</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Số lần thi:</span>
              <span className="font-semibold">Tối đa {exam.maxAttempts} lần</span>
            </div>
          </div>

          {questions.length === 0 ? (
            <div className="text-center py-4">
              <AlertTriangle size={32} className="text-amber-500 mx-auto mb-2"/>
              <p className="text-slate-600">Đề thi chưa có câu hỏi. Liên hệ giảng viên!</p>
            </div>
          ) : (
            <>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
                <h4 className="font-semibold text-amber-800 flex items-center gap-2 mb-2">
                  <Shield size={16}/> Quy định thi
                </h4>
                <ul className="text-sm text-amber-700 space-y-1 list-disc list-inside">
                  <li>Không chuyển tab hoặc ra ngoài trình duyệt</li>
                  <li>Không mở DevTools (F12)</li>
                  <li>Vi phạm <strong>{MAX_WARNINGS} lần</strong> → tự động nộp bài</li>
                  <li>Hết giờ sẽ tự động nộp</li>
                  <li>Mỗi thí sinh chỉ thi <strong>1 lần</strong></li>
                </ul>
              </div>
              <button onClick={handleStart} className="btn-primary w-full justify-center py-3 text-base">
                <Play size={18}/> Bắt đầu thi ngay
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // *** MÀN HÌNH THI CHÍNH ***
  return (
    <div ref={examRef} className="min-h-screen bg-slate-900 flex flex-col select-none">
      {/* Warning overlay */}
      {warningMsg && (
        <div className="fixed top-0 inset-x-0 z-50 bg-red-600 text-white px-6 py-4 flex items-center gap-3 shadow-2xl animate-bounce">
          <AlertTriangle size={20}/>
          <span className="font-semibold">{warningMsg}</span>
          <div className="ml-auto flex gap-1">
            {Array.from({length: MAX_WARNINGS}).map((_, i) => (
              <div key={i} className={`w-3 h-3 rounded-full ${i < warnings ? 'bg-white' : 'bg-red-400'}`}/>
            ))}
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-slate-800 border-b border-slate-700 px-6 py-3 flex items-center justify-between sticky top-0 z-10">
        <div>
          <p className="text-white font-bold">{exam.title}</p>
          <p className="text-slate-400 text-sm">{classInfo?.name}</p>
        </div>
        <div className="flex items-center gap-6">
          {/* Đã trả lời */}
          <div className="text-center">
            <p className="text-slate-400 text-xs">Đã trả lời</p>
            <p className="text-white font-bold">{answered}/{questions.length}</p>
          </div>
          {/* Cảnh báo */}
          <div className="text-center">
            <p className="text-slate-400 text-xs">Cảnh báo</p>
            <p className={`font-bold ${warnings >= 2 ? 'text-red-400' : warnings >= 1 ? 'text-amber-400' : 'text-white'}`}>
              {warnings}/{MAX_WARNINGS}
            </p>
          </div>
          {/* Timer */}
          <div className={`text-center px-4 py-2 rounded-xl ${timeLeft <= 60 ? 'bg-red-900 animate-pulse' : timeLeft <= 300 ? 'bg-amber-900' : 'bg-slate-700'}`}>
            <p className="text-slate-400 text-xs">Thời gian</p>
            <p className={`font-bold font-mono text-xl ${timeLeft <= 60 ? 'text-red-400' : timeLeft <= 300 ? 'text-amber-400' : 'text-white'}`}>
              {formatTime(timeLeft)}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar câu hỏi */}
        <div className="w-20 bg-slate-800 border-r border-slate-700 overflow-y-auto p-2 flex flex-col gap-1">
          {questions.map((_, i) => (
            <button key={i} onClick={() => setCurrentQ(i)}
              className={`w-full aspect-square rounded-lg text-sm font-bold transition-all ${
                currentQ === i ? 'bg-primary-600 text-white scale-110 shadow-lg' :
                answers[i] !== -1 ? 'bg-green-700 text-white' :
                'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}>
              {i + 1}
            </button>
          ))}
        </div>

        {/* Câu hỏi chính */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-3xl mx-auto">
            <div className="bg-slate-800 rounded-2xl p-6 mb-4">
              <div className="flex items-center gap-2 mb-4">
                <span className="badge badge-blue">Câu {currentQ + 1}/{questions.length}</span>
                {answers[currentQ] !== -1 && <span className="badge badge-green">✓ Đã trả lời</span>}
              </div>
              <p className="text-white text-lg font-medium leading-relaxed">{questions[currentQ]?.content}</p>
            </div>

            <div className="space-y-3">
              {questions[currentQ]?.options.map((opt, oi) => (
                <button key={oi}
                  onClick={() => { const a = [...answers]; a[currentQ] = oi; setAnswers(a); }}
                  className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                    answers[currentQ] === oi
                      ? 'border-primary-500 bg-primary-900 text-white shadow-lg scale-[1.01]'
                      : 'border-slate-600 bg-slate-800 text-slate-200 hover:border-slate-500 hover:bg-slate-700'
                  }`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                      answers[currentQ] === oi ? 'bg-primary-500 text-white' : 'bg-slate-700 text-slate-300'
                    }`}>
                      {['A','B','C','D'][oi]}
                    </div>
                    <span>{opt}</span>
                  </div>
                </button>
              ))}
            </div>

            {/* Điều hướng */}
            <div className="flex items-center justify-between mt-6">
              <button onClick={() => setCurrentQ(q => Math.max(0, q-1))} disabled={currentQ===0}
                className="btn-outline text-slate-300 border-slate-600 hover:bg-slate-700 disabled:opacity-30">
                ← Câu trước
              </button>

              {currentQ === questions.length - 1 ? (
                <button onClick={() => {
                  if (window.confirm(`Nộp bài? Đã trả lời ${answered}/${questions.length} câu.`)) handleSubmit();
                }} className="btn-success">
                  Nộp bài ({answered}/{questions.length})
                </button>
              ) : (
                <button onClick={() => setCurrentQ(q => Math.min(questions.length-1, q+1))}
                  className="btn-primary">
                  Câu tiếp → 
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// GRADES - Bảng điểm
// ============================================================
export function StudentGrades() {
  const { db } = useData();
  const { currentUser } = useAuth();

  const myEnrollments = db.enrollments.filter(e => e.studentId === currentUser.id && e.status === 'enrolled');
  const myClassIds = myEnrollments.map(e => e.classId);
  const myGrades = db.grades.filter(g => g.studentId === currentUser.id);

  const classGrades = myClassIds.map(classId => {
    const cls = db.classes.find(c => c.id === classId);
    const subject = db.subjects.find(s => s.id === cls?.subjectId);
    const grades = myGrades.filter(g => g.classId === classId);
    const avg = grades.length > 0 ? (grades.reduce((a,g) => a + g.score, 0) / grades.length).toFixed(1) : null;
    const passed = avg !== null && Number(avg) >= 5;
    return { cls, subject, grades, avg, passed };
  }).filter(x => x.cls);

  const totalCredits = classGrades.reduce((a, x) => a + (x.subject?.credits || 0), 0);
  const passedCredits = classGrades.filter(x => x.passed).reduce((a, x) => a + (x.subject?.credits || 0), 0);
  const overallGPA = classGrades.filter(x => x.avg !== null).length > 0
    ? (classGrades.filter(x => x.avg !== null).reduce((a, x) => a + Number(x.avg), 0) / classGrades.filter(x => x.avg !== null).length).toFixed(2)
    : null;

  return (
    <div>
      <PageHeader title="Bảng Điểm" subtitle="Kết quả học tập của bạn" />

      {/* Tổng quan GPA */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <StatCard icon={<Award size={20}/>} label="Điểm TB" value={overallGPA || '—'} color="purple"/>
        <StatCard icon={<BookOpen size={20}/>} label="Tổng tín chỉ" value={totalCredits} color="blue"/>
        <StatCard icon={<CheckCircle size={20}/>} label="Tín chỉ đạt" value={passedCredits} color="green"/>
        <StatCard icon={<TrendingUp size={20}/>} label="Môn đã thi" value={myGrades.length} color="orange"/>
      </div>

      {/* Bảng điểm môn học */}
      <div className="card mb-6">
        <h2 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <BarChart2 size={18} className="text-primary-600"/> Bảng điểm theo môn
        </h2>
        {classGrades.length === 0 ? (
          <EmptyState icon="📊" title="Chưa có dữ liệu điểm" description="Hoàn thành các bài kiểm tra để xem điểm" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Môn học</th>
                  <th>Lớp</th>
                  <th>Số bài đã thi</th>
                  <th>Điểm TB</th>
                  <th>Tín chỉ</th>
                  <th>Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {classGrades.map(({ cls, subject, grades, avg, passed }) => (
                  <tr key={cls.id}>
                    <td className="font-medium">{subject?.name || '—'}</td>
                    <td className="text-slate-500">{cls.name}</td>
                    <td>{grades.length} / {db.exams.filter(e => e.classId === cls.id).length}</td>
                    <td>
                      {avg !== null ? (
                        <span className={`text-xl font-bold ${Number(avg)>=8?'text-green-600':Number(avg)>=6.5?'text-blue-600':Number(avg)>=5?'text-amber-600':'text-red-600'}`}>
                          {avg}
                        </span>
                      ) : <span className="text-slate-400">Chưa thi</span>}
                    </td>
                    <td>{subject?.credits || 0} TC</td>
                    <td>
                      {avg !== null ? (
                        <span className={`badge ${passed ? 'badge-green' : 'badge-red'}`}>
                          {passed ? '✅ Đạt' : '❌ Không đạt'}
                        </span>
                      ) : <span className="badge badge-gray">Chưa có</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
              {classGrades.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 font-bold">
                    <td colSpan={4} className="px-4 py-3">GPA tổng kết</td>
                    <td className="px-4 py-3">{passedCredits}/{totalCredits} TC đạt</td>
                    <td className="px-4 py-3 text-primary-600 text-lg">{overallGPA || '—'}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>

      {/* Chi tiết từng bài thi */}
      {myGrades.length > 0 && (
        <div className="card">
          <h2 className="font-bold text-slate-800 mb-4">Chi tiết từng bài kiểm tra</h2>
          <div className="space-y-3">
            {myGrades.sort((a,b) => new Date(b.submittedAt) - new Date(a.submittedAt)).map(g => {
              const exam = db.exams.find(e => e.id === g.examId);
              const cls = db.classes.find(c => c.id === g.classId);
              const subject = db.subjects.find(s => s.id === cls?.subjectId);
              return (
                <div key={g.id} className={`flex items-center justify-between p-4 rounded-xl border-l-4 ${g.status==='pass' ? 'border-l-green-500 bg-green-50' : 'border-l-red-500 bg-red-50'}`}>
                  <div>
                    <p className="font-semibold text-slate-800">{exam?.title}</p>
                    <p className="text-sm text-slate-500">{subject?.name} • {cls?.name}</p>
                    <p className="text-xs text-slate-400">{new Date(g.submittedAt).toLocaleString('vi-VN')} • Thời gian: {Math.floor((g.timeSpent||0)/60)} phút</p>
                  </div>
                  <div className="text-right">
                    <p className={`text-3xl font-bold ${g.status==='pass'?'text-green-600':'text-red-600'}`}>{g.score}</p>
                    <p className="text-xs text-slate-400">/ 10</p>
                    <span className={`badge ${g.status==='pass' ? 'badge-green' : 'badge-red'}`}>
                      {g.status === 'pass' ? 'Đạt' : 'Không đạt'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
