// ============================================================
// TRAINING DEPARTMENT PAGES
// SubjectManagement: quản lý môn học, submit lên Hiệu Trưởng
// ClassManagement: tạo lớp học từ đề xuất Trưởng BM
// ProposalManagement: xét duyệt đề xuất từ Trưởng BM
// ============================================================

import { useState, useMemo } from 'react';
import {
  BookOpen, Plus, CheckCircle, XCircle, Send, Eye,
  School, Search, Filter, Users, Calendar, Clock
} from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  Modal, ConfirmDialog, StatusBadge, showToast,
  PageHeader, StatCard, EmptyState,
} from '../../components/ui';

// ============================================================
// SUBJECT MANAGEMENT - Quản lý môn học
// ============================================================
export function SubjectManagement() {
  const { db, proposeSubject, submitSubjectToPrincipal, approveSubject, rejectSubject } = useData();
  const { currentUser } = useAuth();

  const [tab, setTab] = useState('all'); // 'all' | 'pending' | 'approved'
  const [createModal, setCreateModal] = useState(false);
  const [viewModal, setViewModal] = useState(null);
  const [submitConfirm, setSubmitConfirm] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const [form, setForm] = useState({ name: '', code: '', credits: 3, description: '' });
  const [formErrors, setFormErrors] = useState({});

  const subjects = useMemo(() => {
    if (tab === 'pending') return db.subjects.filter(s => ['pending_training', 'pending_principal'].includes(s.status));
    if (tab === 'approved') return db.subjects.filter(s => s.status === 'approved');
    if (tab === 'rejected') return db.subjects.filter(s => s.status === 'rejected');
    return db.subjects;
  }, [db.subjects, tab]);

  const stats = {
    total: db.subjects.length,
    pending: db.subjects.filter(s => ['pending_training', 'pending_principal'].includes(s.status)).length,
    approved: db.subjects.filter(s => s.status === 'approved').length,
    rejected: db.subjects.filter(s => s.status === 'rejected').length,
  };

  const getUserName = (id) => db.users.find(u => u.id === id)?.fullName || '—';

  const validateForm = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Nhập tên môn học';
    if (!form.code.trim()) e.code = 'Nhập mã môn';
    if (!form.credits || form.credits < 1) e.credits = 'Số tín chỉ phải ≥ 1';
    return e;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const errs = validateForm();
    if (Object.keys(errs).length > 0) { setFormErrors(errs); return; }
    const result = await proposeSubject({ ...form, credits: Number(form.credits) });
    if (!result.success) { showToast(result.message || 'Mã môn học đã tồn tại hoặc có lỗi', 'error'); return; }
    showToast(`Đã tạo môn "${form.name}" và gửi lên hàng chờ!`, 'success');
    setCreateModal(false);
    setForm({ name: '', code: '', credits: 3, description: '' });
    setFormErrors({});
  };

  const handleSubmitToPrincipal = async (sub) => {
    const result = await submitSubjectToPrincipal(sub.id);
    if (result.success) showToast(`Đã gửi môn "${sub.name}" lên Hiệu Trưởng phê duyệt!`, 'success');
    else showToast(result.message || 'Thao tác thất bại', 'error');
    setSubmitConfirm(null);
  };

  const statusLabel = { pending_training: 'Chờ Phòng ĐT', pending_principal: 'Chờ Hiệu Trưởng', approved: 'Đã duyệt', rejected: 'Từ chối' };

  return (
    <div>
      <PageHeader title="Quản lý Môn học" subtitle="Tạo, xem xét và trình duyệt các môn học">
        <button onClick={() => setCreateModal(true)} className="btn-primary">
          <Plus size={16} /> Thêm môn học
        </button>
      </PageHeader>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <StatCard icon={<BookOpen size={20} />} label="Tổng môn" value={stats.total} color="blue" onClick={() => setTab('all')} />
        <StatCard icon={<Clock size={20} />} label="Chờ duyệt" value={stats.pending} color="yellow" onClick={() => setTab('pending')} />
        <StatCard icon={<CheckCircle size={20} />} label="Đã duyệt" value={stats.approved} color="green" onClick={() => setTab('approved')} />
        <StatCard icon={<XCircle size={20} />} label="Từ chối" value={stats.rejected} color="red" onClick={() => setTab('rejected')} />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 bg-slate-100 rounded-xl p-1 w-fit">
        {[['all','Tất cả'],['pending','Chờ duyệt'],['approved','Đã duyệt'],['rejected','Từ chối']].map(([v,l]) => (
          <button key={v} onClick={() => setTab(v)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${tab === v ? 'bg-white shadow-sm text-primary-600' : 'text-slate-500 hover:text-slate-700'}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="card">
        {subjects.length === 0 ? (
          <EmptyState icon="📚" title="Chưa có môn học nào" description="Nhấn '+ Thêm môn học' để tạo mới" />
        ) : (
          <div className="space-y-3">
            {subjects.map(sub => (
              <div key={sub.id} className="border border-slate-200 rounded-xl p-4 hover:shadow-sm transition-all">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-bold text-slate-800">{sub.name}</span>
                      <span className="badge badge-gray font-mono text-xs">{sub.code}</span>
                      <span className="badge badge-blue">{sub.credits} TC</span>
                      <StatusBadge status={sub.status} />
                    </div>
                    <p className="text-slate-500 text-sm">{sub.description || 'Chưa có mô tả'}</p>
                    {sub.rejectReason && (
                      <p className="text-red-500 text-xs mt-1">❌ Lý do từ chối: {sub.rejectReason}</p>
                    )}
                    <p className="text-xs text-slate-400 mt-1">
                      Tạo bởi: {getUserName(sub.createdBy)} • {new Date(sub.createdAt).toLocaleDateString('vi-VN')}
                    </p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    {/* Phòng ĐT submit lên Hiệu Trưởng */}
                    {sub.status === 'pending_training' && (
                      <button onClick={() => setSubmitConfirm(sub)} className="btn-primary-sm">
                        <Send size={13} /> Trình Hiệu Trưởng
                      </button>
                    )}
                    {sub.status === 'pending_principal' && (
                      <span className="badge badge-yellow">⏳ Chờ Hiệu Trưởng</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal tạo môn */}
      <Modal isOpen={createModal} onClose={() => setCreateModal(false)} title="➕ Thêm môn học mới" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group col-span-2">
              <label className="form-label">Tên môn học *</label>
              <input className={`form-input ${formErrors.name?'border-red-400':''}`}
                value={form.name} onChange={e => setForm({...form,name:e.target.value})}
                placeholder="Lập Trình Java..." />
              {formErrors.name && <p className="form-error">{formErrors.name}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Mã môn *</label>
              <input className={`form-input font-mono ${formErrors.code?'border-red-400':''}`}
                value={form.code} onChange={e => setForm({...form,code:e.target.value.toUpperCase()})}
                placeholder="JAVA101" />
              {formErrors.code && <p className="form-error">{formErrors.code}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Số tín chỉ *</label>
              <input type="number" min="1" max="10" className={`form-input ${formErrors.credits?'border-red-400':''}`}
                value={form.credits} onChange={e => setForm({...form,credits:e.target.value})} />
              {formErrors.credits && <p className="form-error">{formErrors.credits}</p>}
            </div>
            <div className="form-group col-span-2">
              <label className="form-label">Mô tả</label>
              <textarea className="form-input" rows={3} value={form.description}
                onChange={e => setForm({...form,description:e.target.value})}
                placeholder="Mô tả nội dung môn học..." />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setCreateModal(false)} className="btn-outline">Hủy</button>
            <button type="submit" className="btn-primary">Tạo môn học</button>
          </div>
        </form>
      </Modal>

      {/* Confirm submit lên HT */}
      <ConfirmDialog isOpen={!!submitConfirm} onClose={() => setSubmitConfirm(null)}
        onConfirm={() => handleSubmitToPrincipal(submitConfirm)}
        title="Trình Hiệu Trưởng phê duyệt?"
        message={`Môn học "${submitConfirm?.name}" sẽ được gửi lên Hiệu Trưởng để phê duyệt.`}
        type="info" />
    </div>
  );
}

// ============================================================
// CLASS MANAGEMENT - Tạo lớp từ đề xuất Trưởng BM
// ============================================================
export function ClassManagement() {
  const { db, createClass } = useData();
  const { currentUser } = useAuth();

  const [createModal, setCreateModal] = useState(false);
  const [form, setForm] = useState({
    subjectId: '', name: '', capacity: 30, schedule: '',
    room: '', semester: 'HK1-2024', deptHeadId: '',
    lecturerId: '', startDate: '', endDate: '',
  });
  const [formErrors, setFormErrors] = useState({});

  const approvedSubjects = db.subjects.filter(s => s.status === 'approved');
  const deptHeads = db.users.filter(u => u.role === 'depthead' && u.status === 'active');
  const lecturers = db.users.filter(u => u.role === 'lecturer' && u.status === 'active');

  const stats = {
    total: db.classes.length,
    open: db.classes.filter(c => c.status === 'open').length,
    full: db.classes.filter(c => c.status === 'full').length,
    totalStudents: db.enrollments.filter(e => e.status === 'enrolled').length,
  };

  const getSubjectName = (id) => db.subjects.find(s => s.id === id)?.name || '—';
  const getUserName = (id) => db.users.find(u => u.id === id)?.fullName || '—';

  const validateForm = () => {
    const e = {};
    if (!form.subjectId) e.subjectId = 'Chọn môn học';
    if (!form.name.trim()) e.name = 'Nhập tên lớp';
    if (!form.capacity || form.capacity < 1) e.capacity = 'Số lượng ≥ 1';
    if (!form.schedule.trim()) e.schedule = 'Nhập lịch học';
    if (!form.deptHeadId) e.deptHeadId = 'Chọn Trưởng BM';
    return e;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const errs = validateForm();
    if (Object.keys(errs).length > 0) { setFormErrors(errs); return; }
    const result = await createClass({ ...form, subjectId: Number(form.subjectId), capacity: Number(form.capacity), deptHeadId: Number(form.deptHeadId), lecturerId: form.lecturerId ? Number(form.lecturerId) : null });
    if (!result.success) { showToast(result.message || 'Tạo lớp thất bại', 'error'); return; }
    showToast(`Tạo lớp "${form.name}" thành công!`, 'success');
    setCreateModal(false);
    setForm({ subjectId:'', name:'', capacity:30, schedule:'', room:'', semester:'HK1-2024', deptHeadId:'', lecturerId:'', startDate:'', endDate:'' });
    setFormErrors({});
  };

  return (
    <div>
      <PageHeader title="Quản lý Lớp học" subtitle="Tạo và theo dõi các lớp học">
        <button onClick={() => setCreateModal(true)} className="btn-primary">
          <Plus size={16} /> Tạo lớp mới
        </button>
      </PageHeader>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <StatCard icon={<School size={20} />} label="Tổng lớp" value={stats.total} color="blue" />
        <StatCard icon={<CheckCircle size={20} />} label="Đang mở" value={stats.open} color="green" />
        <StatCard icon={<XCircle size={20} />} label="Đã đầy" value={stats.full} color="red" />
        <StatCard icon={<Users size={20} />} label="Tổng SV đăng ký" value={stats.totalStudents} color="purple" />
      </div>

      <div className="card">
        {db.classes.length === 0 ? (
          <EmptyState icon="🏫" title="Chưa có lớp học nào" description="Tạo lớp học từ danh sách môn đã được duyệt" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Lớp học</th>
                  <th>Môn học</th>
                  <th>Giảng viên</th>
                  <th>Lịch học</th>
                  <th>Sĩ số</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {db.classes.map(cls => {
                  const enrolled = db.enrollments.filter(e => e.classId === cls.id && e.status === 'enrolled').length;
                  return (
                    <tr key={cls.id}>
                      <td>
                        <p className="font-medium text-slate-800">{cls.name}</p>
                        <p className="text-xs text-slate-400">{cls.room} • {cls.semester}</p>
                      </td>
                      <td className="text-slate-600">{getSubjectName(cls.subjectId)}</td>
                      <td className="text-slate-600 text-sm">{cls.lecturerId ? getUserName(cls.lecturerId) : <span className="text-amber-500">Chưa phân công</span>}</td>
                      <td className="text-slate-600 text-sm">{cls.schedule}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{enrolled}/{cls.capacity}</span>
                          <div className="w-16 bg-slate-200 rounded-full h-1.5">
                            <div className="bg-primary-500 h-1.5 rounded-full" style={{ width: `${(enrolled/cls.capacity)*100}%` }} />
                          </div>
                        </div>
                      </td>
                      <td><StatusBadge status={cls.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal tạo lớp */}
      <Modal isOpen={createModal} onClose={() => setCreateModal(false)} title="🏫 Tạo lớp học mới" size="lg">
        <form onSubmit={handleCreate}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="form-group sm:col-span-2">
              <label className="form-label">Môn học *</label>
              <select className={`form-select ${formErrors.subjectId?'border-red-400':''}`}
                value={form.subjectId} onChange={e => setForm({...form, subjectId:e.target.value})}>
                <option value="">-- Chọn môn học --</option>
                {approvedSubjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
              {formErrors.subjectId && <p className="form-error">{formErrors.subjectId}</p>}
            </div>
            <div className="form-group sm:col-span-2">
              <label className="form-label">Tên lớp *</label>
              <input className={`form-input ${formErrors.name?'border-red-400':''}`}
                value={form.name} onChange={e => setForm({...form,name:e.target.value})}
                placeholder="Java - Nhóm 01" />
              {formErrors.name && <p className="form-error">{formErrors.name}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Sĩ số tối đa *</label>
              <input type="number" min="1" className={`form-input ${formErrors.capacity?'border-red-400':''}`}
                value={form.capacity} onChange={e => setForm({...form,capacity:e.target.value})} />
              {formErrors.capacity && <p className="form-error">{formErrors.capacity}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Phòng học</label>
              <input className="form-input" value={form.room}
                onChange={e => setForm({...form,room:e.target.value})} placeholder="P.201" />
            </div>
            <div className="form-group sm:col-span-2">
              <label className="form-label">Lịch học *</label>
              <input className={`form-input ${formErrors.schedule?'border-red-400':''}`}
                value={form.schedule} onChange={e => setForm({...form,schedule:e.target.value})}
                placeholder="Thứ 2 & 4, 07:30 - 09:30" />
              {formErrors.schedule && <p className="form-error">{formErrors.schedule}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Trưởng Bộ Môn quản lý *</label>
              <select className={`form-select ${formErrors.deptHeadId?'border-red-400':''}`}
                value={form.deptHeadId} onChange={e => setForm({...form,deptHeadId:e.target.value})}>
                <option value="">-- Chọn Trưởng BM --</option>
                {deptHeads.map(u => <option key={u.id} value={u.id}>{u.fullName}</option>)}
              </select>
              {formErrors.deptHeadId && <p className="form-error">{formErrors.deptHeadId}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Giảng Viên (tuỳ chọn)</label>
              <select className="form-select" value={form.lecturerId}
                onChange={e => setForm({...form,lecturerId:e.target.value})}>
                <option value="">-- Chưa phân công --</option>
                {lecturers.map(u => <option key={u.id} value={u.id}>{u.fullName}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Học kỳ</label>
              <input className="form-input" value={form.semester}
                onChange={e => setForm({...form,semester:e.target.value})} />
            </div>
            <div className="form-group">
              <label className="form-label">Ngày bắt đầu</label>
              <input type="date" className="form-input" value={form.startDate}
                onChange={e => setForm({...form,startDate:e.target.value})} />
            </div>
          </div>
          <div className="flex justify-end gap-3 mt-2">
            <button type="button" onClick={() => setCreateModal(false)} className="btn-outline">Hủy</button>
            <button type="submit" className="btn-primary">🏫 Tạo lớp học</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================
// PROPOSAL MANAGEMENT - Xét duyệt đề xuất từ Trưởng BM
// ============================================================
export function TrainingProposals() {
  const { db, approveProposal, rejectProposal } = useData();
  const { currentUser } = useAuth();
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [approveConfirm, setApproveConfirm] = useState(null);

  const pendingProposals = db.proposals.filter(p => p.status === 'pending_training')
    .sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  const resolvedProposals = db.proposals.filter(p => p.status !== 'pending_training')
    .sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));

  const getSubjectName = (id) => db.subjects.find(s => s.id === id)?.name || '—';
  const getUserName = (id) => db.users.find(u => u.id === id)?.fullName || '—';

  const handleApprove = async (p) => {
    const result = await approveProposal(p.id, currentUser.id);
    if (result.success) showToast(`✅ Đã duyệt đề xuất mở lớp của Trưởng BM!`, 'success');
    else showToast(result.message || 'Thao tác thất bại', 'error');
    setApproveConfirm(null);
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) { showToast('Nhập lý do từ chối', 'error'); return; }
    const result = await rejectProposal(rejectModal.id, currentUser.id, rejectReason);
    if (result.success) showToast('Đã từ chối đề xuất', 'warning');
    else showToast(result.message || 'Thao tác thất bại', 'error');
    setRejectModal(null); setRejectReason('');
  };

  return (
    <div>
      <PageHeader title="Đề xuất Mở lớp" subtitle="Xét duyệt đề xuất mở lớp từ Trưởng Bộ Môn" />

      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard icon={<Clock size={20}/>} label="Chờ xử lý" value={pendingProposals.length} color="yellow" />
        <StatCard icon={<CheckCircle size={20}/>} label="Đã duyệt" value={db.proposals.filter(p=>p.status==='approved').length} color="green" />
        <StatCard icon={<XCircle size={20}/>} label="Từ chối" value={db.proposals.filter(p=>p.status==='rejected').length} color="red" />
      </div>

      {/* Pending */}
      <div className="card mb-6">
        <h2 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
          <Clock size={18} className="text-amber-500" /> Đang chờ xử lý
          {pendingProposals.length > 0 && <span className="badge badge-yellow">{pendingProposals.length}</span>}
        </h2>
        {pendingProposals.length === 0 ? (
          <EmptyState icon="📋" title="Không có đề xuất chờ xử lý" />
        ) : (
          <div className="space-y-3">
            {pendingProposals.map(p => (
              <div key={p.id} className="border border-amber-200 bg-amber-50/40 rounded-xl p-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-800">
                      Đề xuất mở <span className="text-primary-600">{p.requestedClasses} lớp</span> môn <span className="text-primary-600">{getSubjectName(p.subjectId)}</span>
                    </p>
                    {p.note && <p className="text-slate-500 text-sm mt-1">💬 {p.note}</p>}
                    <p className="text-xs text-slate-400 mt-2">
                      Từ: {getUserName(p.requestedBy)} • {new Date(p.createdAt).toLocaleString('vi-VN')}
                    </p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button onClick={() => setApproveConfirm(p)} className="btn-success-sm">
                      <CheckCircle size={13}/> Duyệt
                    </button>
                    <button onClick={() => { setRejectModal(p); setRejectReason(''); }} className="btn-danger-sm">
                      <XCircle size={13}/> Từ chối
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Resolved */}
      {resolvedProposals.length > 0 && (
        <div className="card">
          <h2 className="font-bold text-slate-800 mb-4">Lịch sử xử lý</h2>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Đề xuất</th><th>Người gửi</th><th>Ngày gửi</th><th>Trạng thái</th><th>Lý do</th></tr>
              </thead>
              <tbody>
                {resolvedProposals.map(p => (
                  <tr key={p.id}>
                    <td>Mở {p.requestedClasses} lớp {getSubjectName(p.subjectId)}</td>
                    <td>{getUserName(p.requestedBy)}</td>
                    <td className="text-sm text-slate-500">{new Date(p.createdAt).toLocaleDateString('vi-VN')}</td>
                    <td><StatusBadge status={p.status} /></td>
                    <td className="text-sm text-slate-500">{p.rejectReason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog isOpen={!!approveConfirm} onClose={() => setApproveConfirm(null)}
        onConfirm={() => handleApprove(approveConfirm)}
        title="Duyệt đề xuất mở lớp?"
        message={`Cho phép Trưởng BM mở ${approveConfirm?.requestedClasses} lớp môn "${getSubjectName(approveConfirm?.subjectId)}".`}
        type="info" />

      <Modal isOpen={!!rejectModal} onClose={() => setRejectModal(null)} title="❌ Từ chối đề xuất" size="sm">
        <div className="space-y-4">
          <p className="text-slate-600">Từ chối đề xuất: <strong>{getSubjectName(rejectModal?.subjectId)}</strong></p>
          <div className="form-group">
            <label className="form-label">Lý do từ chối *</label>
            <textarea className="form-input" rows={3} value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Nhập lý do..." />
          </div>
          <div className="flex gap-3">
            <button onClick={() => setRejectModal(null)} className="btn-outline flex-1 justify-center">Hủy</button>
            <button onClick={handleReject} className="btn-danger flex-1 justify-center">Xác nhận</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
