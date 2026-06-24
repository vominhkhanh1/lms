// ============================================================
// Announcements.jsx - Bảng Thông Báo Toàn Trường
// ============================================================
// Tính năng MỚI - không có trong phiên bản cũ
// - Tất cả role đều xem được (lọc theo targetRoles)
// - Admin/Phòng ĐT/Trưởng BM tạo thông báo mới
// - Ghim thông báo quan trọng
// - Lọc theo loại: urgent, event, schedule, exam, general
// ============================================================

import { useState, useMemo } from 'react';
import {
  Bell, Plus, Trash2, Pin, PinOff, Filter,
  AlertTriangle, Calendar, FileText, BookOpen,
  Info, Megaphone, Clock, ChevronDown, ChevronUp,
} from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import {
  Modal, ConfirmDialog, showToast,
  PageHeader, EmptyState,
} from '../components/ui';

// ── Cấu hình loại thông báo ──────────────────────────────────
const TYPE_CONFIG = {
  urgent:   { label: 'Khẩn cấp',  icon: <AlertTriangle size={16}/>, color: 'bg-red-50 border-red-300',    badge: 'badge-red',    textColor: 'text-red-700'    },
  schedule: { label: 'Lịch học',  icon: <Calendar size={16}/>,      color: 'bg-blue-50 border-blue-200',  badge: 'badge-blue',   textColor: 'text-blue-700'   },
  exam:     { label: 'Thi cử',    icon: <FileText size={16}/>,      color: 'bg-amber-50 border-amber-200',badge: 'badge-yellow', textColor: 'text-amber-700'  },
  event:    { label: 'Sự kiện',   icon: <Megaphone size={16}/>,     color: 'bg-purple-50 border-purple-200',badge:'badge-purple', textColor: 'text-purple-700' },
  general:  { label: 'Thông tin', icon: <Info size={16}/>,          color: 'bg-slate-50 border-slate-200', badge: 'badge-gray',  textColor: 'text-slate-700'  },
};

// Roles được phép tạo thông báo
const CAN_CREATE = ['admin', 'training', 'depthead', 'principal'];

// ── FORM TẠO THÔNG BÁO ────────────────────────────────────────
function AnnouncementForm({ onSave, onClose }) {
  const [form, setForm] = useState({
    title: '', content: '', type: 'general',
    targetRoles: null, isPinned: false,
  });
  const [errors, setErrors] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.title.trim()) errs.title = 'Nhập tiêu đề thông báo';
    if (!form.content.trim()) errs.content = 'Nhập nội dung';
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    onSave(form);
  };

  const ROLE_OPTIONS = [
    { value: 'student',  label: 'Sinh viên' },
    { value: 'lecturer', label: 'Giảng viên' },
    { value: 'depthead', label: 'Trưởng Bộ Môn' },
    { value: 'training', label: 'Phòng Đào Tạo' },
    { value: 'principal',label: 'Hiệu Trưởng' },
    { value: 'hr',       label: 'HR' },
  ];

  const toggleRole = (role) => {
    const current = form.targetRoles || [];
    const updated = current.includes(role)
      ? current.filter(r => r !== role)
      : [...current, role];
    setForm({ ...form, targetRoles: updated.length > 0 ? updated : null });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Tiêu đề */}
      <div className="form-group">
        <label className="form-label">Tiêu đề thông báo *</label>
        <input className={`form-input ${errors.title ? 'border-red-400' : ''}`}
          value={form.title}
          onChange={e => setForm({ ...form, title: e.target.value })}
          placeholder="📢 Tiêu đề thông báo..." />
        {errors.title && <p className="form-error">{errors.title}</p>}
      </div>

      {/* Loại + Ghim */}
      <div className="grid grid-cols-2 gap-4">
        <div className="form-group">
          <label className="form-label">Loại thông báo</label>
          <select className="form-select" value={form.type}
            onChange={e => setForm({ ...form, type: e.target.value })}>
            {Object.entries(TYPE_CONFIG).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>
        <div className="form-group flex items-end pb-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.isPinned}
              onChange={e => setForm({ ...form, isPinned: e.target.checked })}
              className="w-4 h-4 accent-primary-600" />
            <span className="text-sm font-medium text-slate-700">📌 Ghim lên đầu</span>
          </label>
        </div>
      </div>

      {/* Nội dung */}
      <div className="form-group">
        <label className="form-label">Nội dung *</label>
        <textarea className={`form-input ${errors.content ? 'border-red-400' : ''}`}
          rows={5} value={form.content}
          onChange={e => setForm({ ...form, content: e.target.value })}
          placeholder="Nội dung chi tiết thông báo..." />
        {errors.content && <p className="form-error">{errors.content}</p>}
      </div>

      {/* Đối tượng nhận */}
      <div className="form-group">
        <label className="form-label">Gửi đến (để trống = gửi tất cả)</label>
        <div className="flex flex-wrap gap-2 mt-1">
          {ROLE_OPTIONS.map(r => {
            const selected = form.targetRoles?.includes(r.value);
            return (
              <button type="button" key={r.value}
                onClick={() => toggleRole(r.value)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                  selected ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-slate-600 border-slate-300 hover:border-primary-400'
                }`}>
                {r.label}
              </button>
            );
          })}
        </div>
        {!form.targetRoles && (
          <p className="form-hint">📢 Gửi đến tất cả người dùng</p>
        )}
      </div>

      <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
        <button type="button" onClick={onClose} className="btn-outline">Hủy</button>
        <button type="submit" className="btn-primary">
          <Megaphone size={15}/> Đăng thông báo
        </button>
      </div>
    </form>
  );
}

// ── MAIN PAGE ─────────────────────────────────────────────────
export default function Announcements() {
  const { db, createAnnouncement, deleteAnnouncement, togglePinAnnouncement } = useData();
  const { currentUser } = useAuth();

  const [createModal, setCreateModal]   = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [filterType, setFilterType]     = useState('all');
  const [expandedId, setExpandedId]     = useState(null);

  const canCreate = CAN_CREATE.includes(currentUser?.role);

  // Lọc thông báo theo role và type
  const announcements = useMemo(() => {
    const all = db.announcements || [];
    return all
      .filter(a => {
        // Lọc theo đối tượng nhận
        if (a.targetRoles && !a.targetRoles.includes(currentUser?.role)) return false;
        // Lọc theo type
        if (filterType !== 'all' && a.type !== filterType) return false;
        return true;
      })
      .sort((a, b) => {
        // Ghim lên đầu
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
  }, [db.announcements, currentUser?.role, filterType]);

  const getCreatorName = (id) => db.users.find(u => u.id === id)?.fullName || '—';

  const formatDate = (iso) => {
    const d = new Date(iso);
    const diff = Math.floor((Date.now() - d) / 1000);
    if (diff < 3600)  return `${Math.floor(diff/60)} phút trước`;
    if (diff < 86400) return `${Math.floor(diff/3600)} giờ trước`;
    return d.toLocaleDateString('vi-VN', { day:'2-digit', month:'2-digit', year:'numeric' });
  };

  const handleCreate = async (data) => {
    const result = await createAnnouncement(data);
    if (!result.success) { showToast(result.message || 'Đăng thông báo thất bại', 'error'); return; }
    showToast('Đã đăng thông báo thành công!', 'success');
    setCreateModal(false);
  };

  const handleDelete = async (ann) => {
    const result = await deleteAnnouncement(ann.id);
    if (result.success) showToast('Đã xóa thông báo', 'warning');
    else showToast(result.message || 'Xóa thất bại', 'error');
    setDeleteConfirm(null);
  };

  // Đếm số lượng theo loại
  const counts = useMemo(() => {
    const all = (db.announcements || []).filter(a =>
      !a.targetRoles || a.targetRoles.includes(currentUser?.role)
    );
    const r = { all: all.length };
    Object.keys(TYPE_CONFIG).forEach(t => {
      r[t] = all.filter(a => a.type === t).length;
    });
    return r;
  }, [db.announcements, currentUser?.role]);

  return (
    <div>
      <PageHeader title="Bảng Thông Báo" subtitle="Thông báo từ Ban Giám Hiệu và các phòng ban">
        {canCreate && (
          <button onClick={() => setCreateModal(true)} className="btn-primary">
            <Plus size={16}/> Đăng thông báo
          </button>
        )}
      </PageHeader>

      {/* Bộ lọc loại */}
      <div className="flex flex-wrap gap-2 mb-6">
        <button onClick={() => setFilterType('all')}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${filterType==='all' ? 'bg-primary-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}>
          Tất cả ({counts.all})
        </button>
        {Object.entries(TYPE_CONFIG).map(([k, v]) => counts[k] > 0 && (
          <button key={k} onClick={() => setFilterType(k)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all ${filterType===k ? 'bg-primary-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}>
            {v.icon} {v.label} ({counts[k]})
          </button>
        ))}
      </div>

      {/* Danh sách thông báo */}
      {announcements.length === 0 ? (
        <div className="card">
          <EmptyState icon="📭" title="Không có thông báo nào"
            description="Hiện chưa có thông báo phù hợp với bạn" />
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map(ann => {
            const cfg = TYPE_CONFIG[ann.type] || TYPE_CONFIG.general;
            const isExpanded = expandedId === ann.id;
            const isLong = ann.content.length > 150;

            return (
              <div key={ann.id}
                className={`border-l-4 bg-white rounded-xl shadow-sm overflow-hidden transition-all hover:shadow-md ${
                  ann.type === 'urgent' ? 'border-l-red-500' :
                  ann.type === 'exam'   ? 'border-l-amber-500' :
                  ann.type === 'event'  ? 'border-l-purple-500' :
                  ann.type === 'schedule' ? 'border-l-blue-500' :
                  'border-l-slate-300'
                }`}>
                <div className="p-4">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        {ann.isPinned && (
                          <span className="flex items-center gap-1 text-xs text-amber-600 font-semibold">
                            <Pin size={11}/> Đã ghim
                          </span>
                        )}
                        <span className={cfg.badge}>{cfg.label}</span>
                        {ann.targetRoles && (
                          <span className="badge badge-teal">
                            Gửi đến: {ann.targetRoles.map(r => ({
                              student:'SV', lecturer:'GV', depthead:'TBM',
                              training:'PĐT', principal:'HT', hr:'HR'
                            }[r] || r)).join(', ')}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-slate-800 text-base leading-snug">
                        {ann.title}
                      </h3>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {canCreate && (
                        <>
                          <button onClick={() => togglePinAnnouncement(ann.id)}
                            className={`p-1.5 rounded-lg hover:bg-slate-100 transition-colors ${ann.isPinned ? 'text-amber-500' : 'text-slate-400'}`}
                            title={ann.isPinned ? 'Bỏ ghim' : 'Ghim'}>
                            {ann.isPinned ? <PinOff size={14}/> : <Pin size={14}/>}
                          </button>
                          <button onClick={() => setDeleteConfirm(ann)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 hover:text-red-600 transition-colors"
                            title="Xóa thông báo">
                            <Trash2 size={14}/>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Nội dung */}
                  <div className="mt-2">
                    <p className={`text-slate-600 text-sm leading-relaxed ${!isExpanded && isLong ? 'line-clamp-2' : ''}`}>
                      {ann.content}
                    </p>
                    {isLong && (
                      <button onClick={() => setExpandedId(isExpanded ? null : ann.id)}
                        className="flex items-center gap-1 text-xs text-primary-600 hover:underline mt-1">
                        {isExpanded ? <><ChevronUp size={12}/> Thu gọn</> : <><ChevronDown size={12}/> Xem thêm</>}
                      </button>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <Clock size={11}/>
                      <span>{formatDate(ann.createdAt)}</span>
                      <span>•</span>
                      <span>{getCreatorName(ann.createdBy)}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal tạo thông báo */}
      <Modal isOpen={createModal} onClose={() => setCreateModal(false)}
        title="📢 Đăng Thông Báo Mới" size="lg">
        <AnnouncementForm
          onSave={handleCreate}
          onClose={() => setCreateModal(false)} />
      </Modal>

      {/* Confirm xóa */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => handleDelete(deleteConfirm)}
        title="Xóa thông báo?"
        message={`Thông báo "${deleteConfirm?.title}" sẽ bị xóa vĩnh viễn.`}
        type="danger" />
    </div>
  );
}
