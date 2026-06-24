// ============================================================
// DEPARTMENT HEAD PAGES
// Proposals: gửi đề xuất mở lớp lên Phòng ĐT
// MyClasses: quản lý lớp được phân công
// LecturerAssignment: phân công Giảng Viên vào lớp
// ============================================================

import { useState, useMemo } from 'react';
import {
  Send, FileText, CheckCircle, XCircle, Clock, School,
  UserCheck, Users, BookOpen, Plus, Edit2
} from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  Modal, ConfirmDialog, StatusBadge, Avatar,
  showToast, PageHeader, StatCard, EmptyState, ProgressBar,
} from '../../components/ui';

// ============================================================
// GỬI ĐỀ XUẤT MỞ LỚP
// ============================================================
export function DeptHeadProposals() {
  const { db, submitProposal, proposeSubject } = useData();
  const { currentUser } = useAuth();

  const [tab, setTab] = useState('open_class'); // 'open_class' | 'new_subject'
  const [modal, setModal] = useState(false);

  // Form đề xuất mở lớp
  const [classForm, setClassForm] = useState({ subjectId: '', requestedClasses: 1, note: '' });
  // Form đề xuất môn học mới
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '', credits: 3, description: '' });
  const [errors, setErrors] = useState({});

  // Chỉ thấy môn học đã approved (trong chương trình)
  const approvedSubjects = db.subjects.filter(s => s.status === 'approved');
  // Các đề xuất của mình
  const myProposals = db.proposals.filter(p => p.requestedBy === currentUser.id)
    .sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));

  const getSubjectName = (id) => db.subjects.find(s => s.id === id)?.name || '—';

  const handleSubmitClassProposal = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!classForm.subjectId) errs.subjectId = 'Chọn môn học';
    if (!classForm.requestedClasses || classForm.requestedClasses < 1) errs.requestedClasses = 'Số lớp ≥ 1';
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    const result = await submitProposal({
      type: 'open_class',
      subjectId: Number(classForm.subjectId),
      requestedClasses: Number(classForm.requestedClasses),
      note: classForm.note,
    });
    if (!result.success) { showToast(result.message || 'Gửi đề xuất thất bại', 'error'); return; }
    showToast('Đã gửi đề xuất mở lớp lên Phòng Đào Tạo!', 'success');
    setModal(false);
    setClassForm({ subjectId: '', requestedClasses: 1, note: '' });
    setErrors({});
  };

  const handleSubmitSubjectProposal = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!subjectForm.name.trim()) errs.name = 'Nhập tên môn';
    if (!subjectForm.code.trim()) errs.code = 'Nhập mã môn';
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    const result = await proposeSubject({ ...subjectForm, credits: Number(subjectForm.credits) });
    if (!result.success) { showToast(result.message || 'Mã môn học đã tồn tại hoặc có lỗi', 'error'); return; }
    showToast('Đã gửi đề xuất môn học mới lên Phòng Đào Tạo!', 'success');
    setModal(false);
    setSubjectForm({ name: '', code: '', credits: 3, description: '' });
    setErrors({});
  };

  const statusColor = { pending_training: 'badge-yellow', approved: 'badge-green', rejected: 'badge-red' };

  return (
    <div>
      <PageHeader title="Gửi Đề Xuất" subtitle="Đề xuất mở lớp hoặc đề xuất môn học mới">
        <button onClick={() => setModal(true)} className="btn-primary">
          <Plus size={16}/> Tạo đề xuất
        </button>
      </PageHeader>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard icon={<Clock size={20}/>} label="Đang chờ" value={myProposals.filter(p=>p.status==='pending_training').length} color="yellow"/>
        <StatCard icon={<CheckCircle size={20}/>} label="Được duyệt" value={myProposals.filter(p=>p.status==='approved').length} color="green"/>
        <StatCard icon={<XCircle size={20}/>} label="Bị từ chối" value={myProposals.filter(p=>p.status==='rejected').length} color="red"/>
      </div>

      {/* Danh sách đề xuất */}
      <div className="card">
        <h2 className="font-bold text-slate-800 mb-4">Các đề xuất đã gửi</h2>
        {myProposals.length === 0 ? (
          <EmptyState icon="📋" title="Chưa có đề xuất nào" description="Nhấn 'Tạo đề xuất' để gửi yêu cầu lên Phòng Đào Tạo" />
        ) : (
          <div className="space-y-3">
            {myProposals.map(p => (
              <div key={p.id} className={`border rounded-xl p-4 ${p.status==='pending_training'?'border-amber-200 bg-amber-50/30':p.status==='approved'?'border-green-200 bg-green-50/30':'border-red-200 bg-red-50/30'}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-800">
                      {p.type === 'open_class'
                        ? `📖 Mở ${p.requestedClasses} lớp: ${getSubjectName(p.subjectId)}`
                        : `📚 Đề xuất môn mới: ${getSubjectName(p.subjectId)}`
                      }
                    </p>
                    {p.note && <p className="text-slate-500 text-sm mt-1">"{p.note}"</p>}
                    {p.rejectReason && <p className="text-red-500 text-sm mt-1">❌ Lý do từ chối: {p.rejectReason}</p>}
                    <p className="text-xs text-slate-400 mt-2">{new Date(p.createdAt).toLocaleString('vi-VN')}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal tạo đề xuất */}
      <Modal isOpen={modal} onClose={() => setModal(false)} title="📋 Tạo Đề Xuất Mới" size="md">
        {/* Tab chọn loại đề xuất */}
        <div className="flex gap-1 mb-5 bg-slate-100 rounded-xl p-1">
          <button onClick={() => { setTab('open_class'); setErrors({}); }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${tab==='open_class'?'bg-white shadow text-primary-600':'text-slate-500'}`}>
            📖 Đề xuất mở lớp
          </button>
          <button onClick={() => { setTab('new_subject'); setErrors({}); }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${tab==='new_subject'?'bg-white shadow text-primary-600':'text-slate-500'}`}>
            📚 Đề xuất môn mới
          </button>
        </div>

        {/* Form mở lớp */}
        {tab === 'open_class' && (
          <form onSubmit={handleSubmitClassProposal} className="space-y-4">
            <div className="form-group">
              <label className="form-label">Môn học *</label>
              <select className={`form-select ${errors.subjectId?'border-red-400':''}`}
                value={classForm.subjectId} onChange={e => setClassForm({...classForm,subjectId:e.target.value})}>
                <option value="">-- Chọn môn học --</option>
                {approvedSubjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
              {errors.subjectId && <p className="form-error">{errors.subjectId}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Số lớp cần mở *</label>
              <input type="number" min="1" max="20" className={`form-input ${errors.requestedClasses?'border-red-400':''}`}
                value={classForm.requestedClasses} onChange={e => setClassForm({...classForm,requestedClasses:e.target.value})} />
              {errors.requestedClasses && <p className="form-error">{errors.requestedClasses}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Ghi chú / Lý do đề xuất</label>
              <textarea className="form-input" rows={3} value={classForm.note}
                onChange={e => setClassForm({...classForm,note:e.target.value})}
                placeholder="Lý do cần mở thêm lớp, số lượng sinh viên dự kiến..." />
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setModal(false)} className="btn-outline">Hủy</button>
              <button type="submit" className="btn-primary"><Send size={15}/> Gửi đề xuất</button>
            </div>
          </form>
        )}

        {/* Form môn mới */}
        {tab === 'new_subject' && (
          <form onSubmit={handleSubmitSubjectProposal} className="space-y-4">
            <div className="bg-blue-50 rounded-xl p-3 text-sm text-blue-700 border border-blue-200">
              ℹ️ Môn học mới sẽ qua quy trình: <strong>Phòng ĐT xét duyệt → Hiệu Trưởng phê duyệt</strong>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group col-span-2">
                <label className="form-label">Tên môn học *</label>
                <input className={`form-input ${errors.name?'border-red-400':''}`}
                  value={subjectForm.name} onChange={e => setSubjectForm({...subjectForm,name:e.target.value})}
                  placeholder="Trí Tuệ Nhân Tạo" />
                {errors.name && <p className="form-error">{errors.name}</p>}
              </div>
              <div className="form-group">
                <label className="form-label">Mã môn *</label>
                <input className={`form-input font-mono ${errors.code?'border-red-400':''}`}
                  value={subjectForm.code} onChange={e => setSubjectForm({...subjectForm,code:e.target.value.toUpperCase()})}
                  placeholder="AI101" />
                {errors.code && <p className="form-error">{errors.code}</p>}
              </div>
              <div className="form-group">
                <label className="form-label">Số tín chỉ</label>
                <input type="number" min="1" max="10" className="form-input"
                  value={subjectForm.credits} onChange={e => setSubjectForm({...subjectForm,credits:e.target.value})} />
              </div>
              <div className="form-group col-span-2">
                <label className="form-label">Mô tả</label>
                <textarea className="form-input" rows={3} value={subjectForm.description}
                  onChange={e => setSubjectForm({...subjectForm,description:e.target.value})}
                  placeholder="Nội dung và mục tiêu môn học..." />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setModal(false)} className="btn-outline">Hủy</button>
              <button type="submit" className="btn-primary"><Send size={15}/> Gửi đề xuất</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

// ============================================================
// MY CLASSES - Các lớp Trưởng BM quản lý
// ============================================================
export function DeptHeadMyClasses() {
  const { db } = useData();
  const { currentUser } = useAuth();

  const myClasses = db.classes.filter(c => c.deptHeadId === currentUser.id);

  const getSubjectName = (id) => db.subjects.find(s => s.id === id)?.name || '—';
  const getLecturerName = (id) => db.users.find(u => u.id === id)?.fullName || null;

  const getEnrolled = (classId) => db.enrollments.filter(e => e.classId === classId && e.status === 'enrolled').length;

  return (
    <div>
      <PageHeader title="Lớp Học Của Tôi" subtitle={`Quản lý ${myClasses.length} lớp học`} />

      {myClasses.length === 0 ? (
        <div className="card"><EmptyState icon="🏫" title="Chưa có lớp học nào" description="Phòng Đào Tạo sẽ phân công lớp cho bạn sau khi duyệt đề xuất" /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {myClasses.map(cls => {
            const enrolled = getEnrolled(cls.id);
            const lecturer = getLecturerName(cls.lecturerId);
            return (
              <div key={cls.id} className="card hover:shadow-md transition-all">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center flex-shrink-0">
                    <School size={20} className="text-primary-600" />
                  </div>
                  <StatusBadge status={cls.status} />
                </div>
                <h3 className="font-bold text-slate-800 mb-1">{cls.name}</h3>
                <p className="text-sm text-slate-500 mb-3">{getSubjectName(cls.subjectId)}</p>

                <div className="space-y-2 text-sm text-slate-600">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">👨‍🏫</span>
                    <span>{lecturer || <span className="text-amber-500 font-medium">Chưa phân công GV</span>}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">📅</span>
                    <span>{cls.schedule}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">🚪</span>
                    <span>{cls.room || 'Chưa có phòng'}</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-slate-500">Sĩ số</span>
                    <span className="font-semibold">{enrolled}/{cls.capacity}</span>
                  </div>
                  <ProgressBar value={enrolled} max={cls.capacity} color={enrolled >= cls.capacity ? 'red' : 'blue'} showLabel={false} />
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
// LECTURER ASSIGNMENT - Trưởng BM phân công Giảng Viên
// ============================================================
export function LecturerAssignment() {
  const { db, assignLecturer } = useData();
  const { currentUser } = useAuth();

  const [assignModal, setAssignModal] = useState(null); // class object
  const [selectedLecturer, setSelectedLecturer] = useState('');
  const [confirmModal, setConfirmModal] = useState(null);

  const myClasses = db.classes.filter(c => c.deptHeadId === currentUser.id);
  const lecturers = db.users.filter(u => u.role === 'lecturer' && u.status === 'active');
  const getSubjectName = (id) => db.subjects.find(s => s.id === id)?.name || '—';
  const getLecturerName = (id) => db.users.find(u => u.id === id)?.fullName || null;

  const handleAssign = async () => {
    if (!selectedLecturer) { showToast('Vui lòng chọn giảng viên!', 'error'); return; }
    const result = await assignLecturer(assignModal.id, Number(selectedLecturer));
    if (!result.success) { showToast(result.message || 'Phân công thất bại', 'error'); return; }
    showToast(`✅ Đã phân công GV cho lớp "${assignModal.name}"!`, 'success');
    setAssignModal(null);
    setSelectedLecturer('');
    setConfirmModal(null);
  };

  const openAssign = (cls) => {
    setAssignModal(cls);
    setSelectedLecturer(cls.lecturerId ? String(cls.lecturerId) : '');
  };

  // Thống kê giảng viên: số lớp đang dạy
  const lecturerLoad = useMemo(() => {
    const map = {};
    db.classes.forEach(c => {
      if (c.lecturerId) map[c.lecturerId] = (map[c.lecturerId] || 0) + 1;
    });
    return map;
  }, [db.classes]);

  return (
    <div>
      <PageHeader title="Phân Công Giảng Viên" subtitle="Gán giảng viên vào các lớp học" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT: Danh sách lớp */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="font-semibold text-slate-700">📚 Lớp học cần phân công</h3>
          {myClasses.length === 0 ? (
            <div className="card"><EmptyState icon="🏫" title="Chưa có lớp học nào" /></div>
          ) : (
            myClasses.map(cls => {
              const lecturer = getLecturerName(cls.lecturerId);
              return (
                <div key={cls.id} className="card hover:shadow-md transition-all">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-slate-800">{cls.name}</p>
                      <p className="text-sm text-slate-500">{getSubjectName(cls.subjectId)} • {cls.schedule}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {lecturer ? (
                        <div className="flex items-center gap-2 bg-green-50 px-3 py-1.5 rounded-lg">
                          <UserCheck size={14} className="text-green-600"/>
                          <span className="text-sm font-medium text-green-700">{lecturer}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 bg-amber-50 px-3 py-1.5 rounded-lg">
                          <span className="text-amber-500 text-sm">Chưa phân công</span>
                        </div>
                      )}
                      <button onClick={() => openAssign(cls)} className="btn-primary-sm">
                        <Edit2 size={13}/> {lecturer ? 'Đổi GV' : 'Phân công'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* RIGHT: Danh sách GV */}
        <div>
          <h3 className="font-semibold text-slate-700 mb-4">👨‍🏫 Giảng viên</h3>
          <div className="space-y-3">
            {lecturers.map(lec => (
              <div key={lec.id} className="card-sm hover:shadow-sm transition-all">
                <div className="flex items-center gap-3">
                  <Avatar user={lec} size="sm"/>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-800 text-sm truncate">{lec.fullName}</p>
                    <p className="text-xs text-slate-400 truncate">{lec.department}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-primary-600">{lecturerLoad[lec.id] || 0}</p>
                    <p className="text-xs text-slate-400">lớp</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal phân công */}
      <Modal isOpen={!!assignModal} onClose={() => setAssignModal(null)} title={`Phân công GV: ${assignModal?.name}`} size="md">
        {assignModal && (
          <div className="space-y-4">
            <div className="bg-slate-50 rounded-xl p-3 text-sm">
              <p className="text-slate-600"><strong>Lớp:</strong> {assignModal.name}</p>
              <p className="text-slate-600 mt-1"><strong>Môn:</strong> {getSubjectName(assignModal.subjectId)}</p>
              <p className="text-slate-600 mt-1"><strong>Lịch:</strong> {assignModal.schedule}</p>
            </div>
            <div className="form-group">
              <label className="form-label">Chọn Giảng Viên *</label>
              <select className="form-select" value={selectedLecturer}
                onChange={e => setSelectedLecturer(e.target.value)}>
                <option value="">-- Chọn giảng viên --</option>
                {lecturers.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.fullName} (đang dạy {lecturerLoad[l.id] || 0} lớp)
                  </option>
                ))}
              </select>
            </div>
            {selectedLecturer && (
              <div className="bg-blue-50 rounded-xl p-3 flex items-center gap-3">
                <Avatar user={lecturers.find(l=>l.id===Number(selectedLecturer))} size="md"/>
                <div>
                  <p className="font-medium text-slate-800">{getLecturerName(Number(selectedLecturer))}</p>
                  <p className="text-sm text-slate-500">Đang dạy {lecturerLoad[Number(selectedLecturer)] || 0} lớp</p>
                </div>
              </div>
            )}
            <div className="flex gap-3 justify-end">
              <button onClick={() => setAssignModal(null)} className="btn-outline">Hủy</button>
              <button onClick={handleAssign} className="btn-primary">
                <UserCheck size={16}/> Xác nhận phân công
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
