// ============================================================
// LECTURER PAGES
// MyClasses: danh sách lớp được phân công
// ClassDetail: bài giảng + bài kiểm tra trong lớp
// ============================================================

import { useState, useMemo } from 'react';
import {
  BookOpen, Plus, Edit2, Trash2, FileText, Clock,
  HelpCircle, ChevronDown, ChevronUp, Users, Eye,
  CheckSquare, AlertCircle, Save, X, BookMarked
} from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  Modal, ConfirmDialog, StatusBadge, Avatar,
  showToast, PageHeader, StatCard, EmptyState,
} from '../../components/ui';

// ============================================================
// DANH SÁCH LỚP GIẢNG DẠY
// ============================================================
export function LecturerMyClasses() {
  const { db } = useData();
  const { currentUser } = useAuth();
  const [selected, setSelected] = useState(null);

  const myClasses = db.classes.filter(c => c.lecturerId === currentUser.id);
  const getSubjectName = (id) => db.subjects.find(s => s.id === id)?.name || '—';
  const getEnrolled = (classId) => db.enrollments.filter(e => e.classId === classId && e.status === 'enrolled').length;

  if (selected) {
    return <ClassDetail cls={selected} onBack={() => setSelected(null)} />;
  }

  return (
    <div>
      <PageHeader title="Lớp Giảng Dạy" subtitle={`Bạn đang dạy ${myClasses.length} lớp`} />

      {myClasses.length === 0 ? (
        <div className="card"><EmptyState icon="📚" title="Chưa có lớp giảng dạy" description="Trưởng Bộ Môn sẽ phân công lớp cho bạn" /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {myClasses.map(cls => {
            const enrolled = getEnrolled(cls.id);
            const lessons = db.lessons.filter(l => l.classId === cls.id).length;
            const exams = db.exams.filter(e => e.classId === cls.id).length;
            return (
              <div key={cls.id} onClick={() => setSelected(cls)}
                className="card hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer border-2 border-transparent hover:border-primary-200">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-11 h-11 bg-gradient-to-br from-primary-500 to-primary-700 rounded-xl flex items-center justify-center shadow-md">
                    <BookMarked size={20} className="text-white"/>
                  </div>
                  <StatusBadge status={cls.status}/>
                </div>
                <h3 className="font-bold text-slate-800 mb-1">{cls.name}</h3>
                <p className="text-sm text-primary-600 font-medium mb-3">{getSubjectName(cls.subjectId)}</p>
                <div className="space-y-1.5 text-xs text-slate-500 mb-4">
                  <div className="flex items-center gap-2"><span>📅</span>{cls.schedule}</div>
                  <div className="flex items-center gap-2"><span>🚪</span>{cls.room || 'Chưa xếp phòng'}</div>
                </div>
                <div className="flex gap-3 text-sm border-t border-slate-100 pt-3">
                  <div className="flex-1 text-center">
                    <p className="font-bold text-slate-800">{enrolled}</p>
                    <p className="text-xs text-slate-400">Sinh viên</p>
                  </div>
                  <div className="flex-1 text-center">
                    <p className="font-bold text-slate-800">{lessons}</p>
                    <p className="text-xs text-slate-400">Bài giảng</p>
                  </div>
                  <div className="flex-1 text-center">
                    <p className="font-bold text-slate-800">{exams}</p>
                    <p className="text-xs text-slate-400">Đề thi</p>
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
// CLASS DETAIL - Quản lý bài giảng + đề thi
// ============================================================
function ClassDetail({ cls, onBack }) {
  const { db, createLesson, updateLesson, deleteLesson, createExam, addQuestion, deleteQuestion } = useData();
  const [tab, setTab] = useState('lessons'); // 'lessons' | 'exams' | 'students'

  const [lessonModal, setLessonModal] = useState(false);
  const [editLesson, setEditLesson] = useState(null);
  const [deleteLessonConfirm, setDeleteLessonConfirm] = useState(null);
  const [examModal, setExamModal] = useState(false);
  const [questionModal, setQuestionModal] = useState(null); // exam object
  const [expandedExam, setExpandedExam] = useState(null);

  // Form bài giảng
  const [lessonForm, setLessonForm] = useState({ title: '', content: '', fileUrl: '', order: 1 });
  // Form bài thi
  const [examForm, setExamForm] = useState({
    title: '', duration: 30, startTime: '', endTime: '',
    passingScore: 5, shuffleQuestions: false, maxAttempts: 1,
  });
  // Form câu hỏi
  const [qForm, setQForm] = useState({ content: '', options: ['', '', '', ''], correct: 0 });
  const [qErrors, setQErrors] = useState({});

  const lessons = db.lessons.filter(l => l.classId === cls.id).sort((a,b) => a.order - b.order);
  const exams = db.exams.filter(e => e.classId === cls.id);
  const students = db.enrollments.filter(e => e.classId === cls.id && e.status === 'enrolled')
    .map(e => db.users.find(u => u.id === e.studentId)).filter(Boolean);
  const getSubjectName = (id) => db.subjects.find(s => s.id === id)?.name || '—';

  // LESSON HANDLERS
  const handleSaveLesson = async (e) => {
    e.preventDefault();
    if (!lessonForm.title.trim()) { showToast('Nhập tiêu đề bài giảng!', 'error'); return; }
    let result;
    if (editLesson) {
      result = await updateLesson(editLesson.id, lessonForm);
      if (result.success) { showToast('Cập nhật bài giảng thành công!', 'success'); setEditLesson(null); }
    } else {
      result = await createLesson({ ...lessonForm, classId: cls.id, order: lessons.length + 1 });
      if (result.success) { showToast('Thêm bài giảng mới thành công! Sinh viên đã được thông báo.', 'success'); setLessonModal(false); }
    }
    if (!result.success) { showToast(result.message || 'Thao tác thất bại', 'error'); return; }
    setLessonForm({ title: '', content: '', fileUrl: '', order: 1 });
  };

  const openEditLesson = (lesson) => {
    setEditLesson(lesson);
    setLessonForm({ title: lesson.title, content: lesson.content || '', fileUrl: lesson.fileUrl || '', order: lesson.order });
  };

  // EXAM HANDLERS
  const handleSaveExam = async (e) => {
    e.preventDefault();
    if (!examForm.title.trim()) { showToast('Nhập tiêu đề đề thi!', 'error'); return; }
    if (!examForm.startTime || !examForm.endTime) { showToast('Chọn thời gian bắt đầu và kết thúc!', 'error'); return; }
    const result = await createExam({ ...examForm, classId: cls.id, status: 'upcoming', duration: Number(examForm.duration), passingScore: Number(examForm.passingScore) });
    if (!result.success) { showToast(result.message || 'Tạo đề thi thất bại', 'error'); return; }
    showToast('Tạo bài kiểm tra thành công! Sinh viên đã được thông báo.', 'success');
    setExamModal(false);
    setExamForm({ title:'', duration:30, startTime:'', endTime:'', passingScore:5, shuffleQuestions:false, maxAttempts:1 });
  };

  // QUESTION HANDLERS
  const handleAddQuestion = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!qForm.content.trim()) errs.content = 'Nhập nội dung câu hỏi';
    if (qForm.options.some(o => !o.trim())) errs.options = 'Nhập đủ 4 đáp án';
    if (Object.keys(errs).length > 0) { setQErrors(errs); return; }
    const result = await addQuestion(questionModal.id, { content: qForm.content, options: qForm.options, correct: qForm.correct });
    if (!result.success) { showToast(result.message || 'Thêm câu hỏi thất bại', 'error'); return; }
    showToast('Thêm câu hỏi thành công!', 'success');
    setQForm({ content: '', options: ['', '', '', ''], correct: 0 });
    setQErrors({});
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={onBack} className="btn-outline-sm"><X size={14}/> Quay lại</button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{cls.name}</h1>
          <p className="text-slate-500 text-sm">{getSubjectName(cls.subjectId)} • {cls.schedule}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-slate-100 rounded-xl p-1 w-fit">
        {[
          ['lessons', `📖 Bài giảng (${lessons.length})`],
          ['exams', `📝 Kiểm tra (${exams.length})`],
          ['students', `👥 Sinh viên (${students.length})`],
        ].map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${tab===v?'bg-white shadow text-primary-600':'text-slate-500 hover:text-slate-700'}`}>
            {l}
          </button>
        ))}
      </div>

      {/* ---- TAB: BÀI GIẢNG ---- */}
      {tab === 'lessons' && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-800">Danh sách bài giảng</h2>
            <button onClick={() => setLessonModal(true)} className="btn-primary">
              <Plus size={15}/> Thêm bài giảng
            </button>
          </div>
          {lessons.length === 0 ? (
            <EmptyState icon="📖" title="Chưa có bài giảng" description="Thêm bài giảng để sinh viên học" />
          ) : (
            <div className="space-y-3">
              {lessons.map((lesson, idx) => (
                <div key={lesson.id} className="border border-slate-200 rounded-xl p-4 hover:shadow-sm transition-all">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex gap-3 flex-1">
                      <div className="w-8 h-8 bg-primary-100 rounded-lg flex items-center justify-center flex-shrink-0 text-primary-600 font-bold text-sm">
                        {idx + 1}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800">{lesson.title}</p>
                        <p className="text-slate-500 text-sm mt-1 line-clamp-2">
                          {lesson.content?.replace(/[#*`]/g, '').substring(0, 100)}...
                        </p>
                        <p className="text-xs text-slate-400 mt-1">{new Date(lesson.createdAt).toLocaleDateString('vi-VN')}</p>
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => openEditLesson(lesson)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-primary-600">
                        <Edit2 size={14}/>
                      </button>
                      <button onClick={() => setDeleteLessonConfirm(lesson)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 hover:text-red-600">
                        <Trash2 size={14}/>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---- TAB: BÀI KIỂM TRA ---- */}
      {tab === 'exams' && (
        <div className="space-y-4">
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-800">Bài kiểm tra</h2>
              <button onClick={() => setExamModal(true)} className="btn-primary"><Plus size={15}/> Tạo đề thi</button>
            </div>
            {exams.length === 0 ? (
              <EmptyState icon="📝" title="Chưa có bài kiểm tra" description="Tạo bài kiểm tra cho sinh viên" />
            ) : (
              <div className="space-y-3">
                {exams.map(exam => {
                  const questions = db.questions.filter(q => q.examId === exam.id);
                  const submissions = db.grades.filter(g => g.examId === exam.id);
                  const isExpanded = expandedExam === exam.id;
                  const now = new Date();
                  const start = new Date(exam.startTime);
                  const end = new Date(exam.endTime);
                  const examStatus = now < start ? 'upcoming' : now > end ? 'ended' : 'active';

                  return (
                    <div key={exam.id} className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="font-bold text-slate-800">{exam.title}</span>
                              <StatusBadge status={examStatus === 'active' ? 'active' : examStatus} />
                            </div>
                            <div className="flex flex-wrap gap-4 text-xs text-slate-500 mt-2">
                              <span>⏱️ {exam.duration} phút</span>
                              <span>❓ {questions.length} câu hỏi</span>
                              <span>🎯 Điểm đạt: {exam.passingScore}/10</span>
                              <span>📊 {submissions.length} lượt nộp</span>
                            </div>
                            <div className="text-xs text-slate-400 mt-1">
                              🕐 {new Date(exam.startTime).toLocaleString('vi-VN')} → {new Date(exam.endTime).toLocaleString('vi-VN')}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button onClick={() => setQuestionModal(exam)} className="btn-primary-sm">
                              <Plus size={13}/> Thêm câu hỏi
                            </button>
                            <button onClick={() => setExpandedExam(isExpanded ? null : exam.id)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
                              {isExpanded ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Expanded: ngân hàng câu hỏi */}
                      {isExpanded && (
                        <div className="border-t border-slate-100 bg-slate-50 p-4">
                          <p className="text-sm font-semibold text-slate-700 mb-3">Ngân hàng câu hỏi ({questions.length})</p>
                          {questions.length === 0 ? (
                            <p className="text-slate-400 text-sm text-center py-4">Chưa có câu hỏi nào</p>
                          ) : (
                            <div className="space-y-3">
                              {questions.map((q, qi) => (
                                <div key={q.id} className="bg-white rounded-lg p-3 border border-slate-200">
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-sm font-medium text-slate-700"><span className="text-primary-600 mr-1">Q{qi+1}.</span>{q.content}</p>
                                    <button onClick={() => { deleteQuestion(q.id); }} className="p-1 hover:bg-red-50 rounded text-red-400 hover:text-red-600 flex-shrink-0">
                                      <Trash2 size={13}/>
                                    </button>
                                  </div>
                                  <div className="mt-2 grid grid-cols-2 gap-1">
                                    {q.options.map((opt, oi) => (
                                      <div key={oi} className={`text-xs px-2 py-1 rounded ${oi===q.correct?'bg-green-100 text-green-700 font-semibold':'text-slate-500'}`}>
                                        {['A','B','C','D'][oi]}. {opt}
                                        {oi===q.correct && ' ✓'}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---- TAB: SINH VIÊN ---- */}
      {tab === 'students' && (
        <div className="card">
          <h2 className="font-bold text-slate-800 mb-4">Danh sách sinh viên ({students.length})</h2>
          {students.length === 0 ? (
            <EmptyState icon="👥" title="Chưa có sinh viên đăng ký" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>#</th><th>Sinh viên</th><th>Mã SV</th><th>Email</th><th>Điểm tổng hợp</th></tr>
                </thead>
                <tbody>
                  {students.map((s, i) => {
                    const grades = db.grades.filter(g => g.studentId === s.id && g.classId === cls.id);
                    const avg = grades.length > 0 ? (grades.reduce((a,g) => a + g.score, 0) / grades.length).toFixed(1) : null;
                    return (
                      <tr key={s.id}>
                        <td className="text-slate-400">{i+1}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <Avatar user={s} size="xs"/>
                            <span className="font-medium text-slate-800">{s.fullName}</span>
                          </div>
                        </td>
                        <td className="text-slate-500 font-mono text-sm">{s.studentId || '—'}</td>
                        <td className="text-slate-500 text-sm">{s.email}</td>
                        <td>
                          {avg !== null ? (
                            <span className={`font-bold ${Number(avg)>=5?'text-green-600':'text-red-600'}`}>{avg}</span>
                          ) : <span className="text-slate-400">Chưa thi</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL: Tạo/Sửa bài giảng */}
      <Modal isOpen={lessonModal || !!editLesson} onClose={() => { setLessonModal(false); setEditLesson(null); setLessonForm({title:'',content:'',fileUrl:'',order:1}); }}
        title={editLesson ? '✏️ Sửa bài giảng' : '📖 Thêm bài giảng mới'} size="xl">
        <form onSubmit={handleSaveLesson} className="space-y-4">
          <div className="form-group">
            <label className="form-label">Tiêu đề bài giảng *</label>
            <input className="form-input" value={lessonForm.title} onChange={e => setLessonForm({...lessonForm,title:e.target.value})} placeholder="Bài 1: Giới thiệu..."/>
          </div>
          <div className="form-group">
            <label className="form-label">Nội dung bài giảng (hỗ trợ Markdown)</label>
            <textarea className="form-input font-mono text-sm" rows={12} value={lessonForm.content}
              onChange={e => setLessonForm({...lessonForm,content:e.target.value})}
              placeholder="## Tiêu đề&#10;Nội dung bài học...&#10;&#10;```code&#10;...&#10;```"/>
          </div>
          <div className="form-group">
            <label className="form-label">Link tài liệu đính kèm (URL)</label>
            <input className="form-input" value={lessonForm.fileUrl}
              onChange={e => setLessonForm({...lessonForm,fileUrl:e.target.value})}
              placeholder="https://drive.google.com/..."/>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => { setLessonModal(false); setEditLesson(null); }} className="btn-outline">Hủy</button>
            <button type="submit" className="btn-primary"><Save size={15}/> {editLesson ? 'Lưu thay đổi' : 'Thêm bài giảng'}</button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Tạo đề thi */}
      <Modal isOpen={examModal} onClose={() => setExamModal(false)} title="📝 Tạo Bài Kiểm Tra" size="lg">
        <form onSubmit={handleSaveExam} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="form-group sm:col-span-2">
              <label className="form-label">Tiêu đề đề thi *</label>
              <input className="form-input" value={examForm.title}
                onChange={e => setExamForm({...examForm,title:e.target.value})}
                placeholder="Kiểm tra giữa kỳ - Java"/>
            </div>
            <div className="form-group">
              <label className="form-label">Thời gian làm bài (phút)</label>
              <input type="number" min="1" className="form-input" value={examForm.duration}
                onChange={e => setExamForm({...examForm,duration:e.target.value})}/>
            </div>
            <div className="form-group">
              <label className="form-label">Điểm đạt (trên 10)</label>
              <input type="number" min="0" max="10" step="0.5" className="form-input"
                value={examForm.passingScore} onChange={e => setExamForm({...examForm,passingScore:e.target.value})}/>
            </div>
            <div className="form-group">
              <label className="form-label">Thời gian bắt đầu *</label>
              <input type="datetime-local" className="form-input" value={examForm.startTime}
                onChange={e => setExamForm({...examForm,startTime:e.target.value})}/>
            </div>
            <div className="form-group">
              <label className="form-label">Thời gian kết thúc *</label>
              <input type="datetime-local" className="form-input" value={examForm.endTime}
                onChange={e => setExamForm({...examForm,endTime:e.target.value})}/>
            </div>
            <div className="form-group sm:col-span-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={examForm.shuffleQuestions}
                  onChange={e => setExamForm({...examForm,shuffleQuestions:e.target.checked})}
                  className="w-4 h-4 accent-primary-600"/>
                <span className="text-sm font-medium text-slate-700">Trộn ngẫu nhiên câu hỏi</span>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setExamModal(false)} className="btn-outline">Hủy</button>
            <button type="submit" className="btn-primary">Tạo đề thi</button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Thêm câu hỏi */}
      <Modal isOpen={!!questionModal} onClose={() => { setQuestionModal(null); setQForm({content:'',options:['','','',''],correct:0}); setQErrors({}); }}
        title={`❓ Thêm câu hỏi: ${questionModal?.title}`} size="lg">
        <div>
          {/* Danh sách câu hỏi hiện tại */}
          <p className="text-sm text-slate-500 mb-3">Đã có {db.questions.filter(q=>q.examId===questionModal?.id).length} câu hỏi</p>
          <form onSubmit={handleAddQuestion} className="space-y-4 border-t border-slate-100 pt-4">
            <div className="form-group">
              <label className="form-label">Nội dung câu hỏi *</label>
              <textarea className="form-input" rows={3} value={qForm.content}
                onChange={e => setQForm({...qForm,content:e.target.value})}
                placeholder="Nhập câu hỏi..."/>
              {qErrors.content && <p className="form-error">{qErrors.content}</p>}
            </div>
            <div>
              <label className="form-label">Các đáp án (chọn đáp án đúng) *</label>
              {qErrors.options && <p className="form-error">{qErrors.options}</p>}
              <div className="space-y-2 mt-2">
                {qForm.options.map((opt, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <input type="radio" name="correct" checked={qForm.correct===i}
                      onChange={() => setQForm({...qForm,correct:i})}
                      className="w-4 h-4 accent-primary-600"/>
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${qForm.correct===i?'bg-green-100 text-green-700':'bg-slate-100 text-slate-500'}`}>
                      {['A','B','C','D'][i]}
                    </span>
                    <input className="form-input flex-1" value={opt}
                      onChange={e => { const o=[...qForm.options]; o[i]=e.target.value; setQForm({...qForm,options:o}); }}
                      placeholder={`Đáp án ${['A','B','C','D'][i]}...`}/>
                    {qForm.correct===i && <span className="text-green-500 text-xs font-semibold">✓ Đúng</span>}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button type="submit" className="btn-primary"><Plus size={15}/> Thêm câu hỏi</button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Confirm xóa bài giảng */}
      <ConfirmDialog isOpen={!!deleteLessonConfirm} onClose={() => setDeleteLessonConfirm(null)}
        onConfirm={async () => { const r = await deleteLesson(deleteLessonConfirm.id); showToast(r.success ? 'Đã xóa bài giảng' : (r.message || 'Xóa thất bại'), r.success ? 'warning' : 'error'); setDeleteLessonConfirm(null); }}
        title="Xóa bài giảng?" message={`Bài giảng "${deleteLessonConfirm?.title}" sẽ bị xóa vĩnh viễn.`} type="danger"/>
    </div>
  );
}
