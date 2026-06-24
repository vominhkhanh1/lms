// ============================================================
// COMMON COMPONENTS - Các component tái sử dụng trong toàn app
// Modal, Badge, ImageUpload, Toast, ConfirmDialog, StatusBadge
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { X, Upload, AlertTriangle, CheckCircle, XCircle, Info, Loader } from 'lucide-react';
import { ROLE_LABELS, ROLE_COLORS } from '../data/database';

// ============================================================
// MODAL - Hộp thoại có overlay
// ============================================================
export function Modal({ isOpen, onClose, title, children, size = 'md', hideClose = false }) {
  // Đóng khi nhấn ESC
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose?.(); };
    if (isOpen) document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  // Khóa scroll khi modal mở
  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  if (!isOpen) return null;

  const sizes = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    full: 'max-w-6xl',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={hideClose ? undefined : onClose}
      />
      {/* Content */}
      <div className={`relative bg-white rounded-2xl shadow-2xl w-full ${sizes[size]} max-h-[90vh] flex flex-col`}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-semibold text-slate-800">{title}</h3>
          {!hideClose && (
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors">
              <X size={18} />
            </button>
          )}
        </div>
        {/* Body */}
        <div className="overflow-y-auto p-6 flex-1">{children}</div>
      </div>
    </div>
  );
}

// ============================================================
// CONFIRM DIALOG - Hộp xác nhận hành động nguy hiểm
// ============================================================
export function ConfirmDialog({ isOpen, onClose, onConfirm, title, message, type = 'danger' }) {
  const colors = {
    danger: { icon: <XCircle size={40} className="text-red-500" />, btn: 'btn-danger' },
    warning: { icon: <AlertTriangle size={40} className="text-amber-500" />, btn: 'btn-warning' },
    info: { icon: <Info size={40} className="text-blue-500" />, btn: 'btn-primary' },
  };
  const { icon, btn } = colors[type] || colors.danger;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="" size="sm" hideClose>
      <div className="text-center">
        <div className="flex justify-center mb-4">{icon}</div>
        <h4 className="text-lg font-semibold text-slate-800 mb-2">{title}</h4>
        <p className="text-slate-500 text-sm mb-6">{message}</p>
        <div className="flex gap-3 justify-center">
          <button onClick={onClose} className="btn-outline">Hủy</button>
          <button onClick={() => { onConfirm(); onClose(); }} className={btn}>Xác nhận</button>
        </div>
      </div>
    </Modal>
  );
}

// ============================================================
// IMAGE UPLOAD - Upload ảnh đại diện (lưu base64)
// ============================================================
export function ImageUpload({ value, onChange, label = 'Ảnh đại diện', size = 'md' }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Vui lòng chọn file ảnh (jpg, png, gif...)');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('File ảnh không được vượt quá 5MB');
      return;
    }
    // Đọc file thành base64
    const reader = new FileReader();
    reader.onload = (e) => onChange(e.target.result);
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    handleFile(file);
  };

  const avatarSizes = { sm: 'w-16 h-16', md: 'w-24 h-24', lg: 'w-32 h-32' };

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div className="flex items-center gap-4">
        {/* Preview ảnh */}
        <div
          className={`${avatarSizes[size]} rounded-full border-2 border-dashed border-slate-300 overflow-hidden flex items-center justify-center bg-slate-50 cursor-pointer hover:border-primary-400 transition-colors`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          style={{ borderColor: dragging ? '#3b82f6' : undefined }}
        >
          {value ? (
            <img src={value} alt="avatar" className="w-full h-full object-cover" />
          ) : (
            <div className="text-center p-2">
              <Upload size={20} className="text-slate-400 mx-auto mb-1" />
              <span className="text-xs text-slate-400">Chọn ảnh</span>
            </div>
          )}
        </div>

        {/* Nút chọn / xóa */}
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => inputRef.current?.click()} className="btn-outline-sm">
            <Upload size={14} /> Chọn ảnh
          </button>
          {value && (
            <button type="button" onClick={() => onChange(null)} className="btn-danger-sm">
              <X size={14} /> Xóa ảnh
            </button>
          )}
          <p className="text-xs text-slate-400">JPG, PNG, GIF tối đa 5MB</p>
        </div>
      </div>

      {/* Input file ẩn */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files[0])}
      />
    </div>
  );
}

// ============================================================
// AVATAR - Hiển thị ảnh hoặc chữ cái đầu tên
// ============================================================
export function Avatar({ user, size = 'md' }) {
  const sizes = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-14 h-14 text-xl',
    xl: 'w-20 h-20 text-2xl',
  };

  const colors = [
    'bg-blue-500', 'bg-purple-500', 'bg-green-500', 'bg-red-500',
    'bg-amber-500', 'bg-pink-500', 'bg-indigo-500', 'bg-teal-500',
  ];
  const colorIndex = (user?.id || 0) % colors.length;

  if (user?.avatar) {
    return (
      <img
        src={user.avatar}
        alt={user.fullName}
        className={`${sizes[size]} rounded-full object-cover ring-2 ring-white`}
      />
    );
  }

  const initials = user?.fullName
    ? user.fullName.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase()
    : '?';

  return (
    <div className={`${sizes[size]} ${colors[colorIndex]} rounded-full flex items-center justify-center text-white font-semibold ring-2 ring-white`}>
      {initials}
    </div>
  );
}

// ============================================================
// ROLE BADGE - Badge hiển thị role
// ============================================================
export function RoleBadge({ role }) {
  return (
    <span className={ROLE_COLORS[role] || 'badge-gray'}>
      {ROLE_LABELS[role] || role}
    </span>
  );
}

// ============================================================
// STATUS BADGE - Badge trạng thái tổng quát
// ============================================================
export function StatusBadge({ status }) {
  const map = {
    active: { cls: 'badge-green', label: 'Hoạt động' },
    inactive: { cls: 'badge-red', label: 'Vô hiệu hóa' },
    open: { cls: 'badge-green', label: 'Đang mở' },
    full: { cls: 'badge-red', label: 'Đã đầy' },
    closed: { cls: 'badge-gray', label: 'Đóng' },
    in_progress: { cls: 'badge-blue', label: 'Đang học' },
    approved: { cls: 'badge-green', label: 'Đã duyệt' },
    rejected: { cls: 'badge-red', label: 'Từ chối' },
    pending_training: { cls: 'badge-yellow', label: 'Chờ Phòng ĐT' },
    pending_principal: { cls: 'badge-orange', label: 'Chờ Hiệu Trưởng' },
    draft: { cls: 'badge-gray', label: 'Bản nháp' },
    enrolled: { cls: 'badge-green', label: 'Đã đăng ký' },
    cancelled: { cls: 'badge-red', label: 'Đã hủy' },
    pass: { cls: 'badge-green', label: 'Đạt' },
    fail: { cls: 'badge-red', label: 'Không đạt' },
    active_exam: { cls: 'badge-blue', label: 'Đang diễn ra' },
    upcoming: { cls: 'badge-yellow', label: 'Sắp diễn ra' },
    ended: { cls: 'badge-gray', label: 'Đã kết thúc' },
  };
  const { cls, label } = map[status] || { cls: 'badge-gray', label: status };
  return <span className={cls}>{label}</span>;
}

// ============================================================
// TOAST - Thông báo popup góc màn hình
// ============================================================
let toastId = 0;
const toastListeners = [];

export function showToast(message, type = 'info') {
  toastId++;
  const toast = { id: toastId, message, type };
  toastListeners.forEach((fn) => fn(toast));
}

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const handler = (toast) => {
      setToasts((prev) => [...prev, toast]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, 3500);
    };
    toastListeners.push(handler);
    return () => {
      const i = toastListeners.indexOf(handler);
      if (i > -1) toastListeners.splice(i, 1);
    };
  }, []);

  const icons = {
    success: <CheckCircle size={18} className="text-emerald-500 flex-shrink-0" />,
    error: <XCircle size={18} className="text-red-500 flex-shrink-0" />,
    warning: <AlertTriangle size={18} className="text-amber-500 flex-shrink-0" />,
    info: <Info size={18} className="text-blue-500 flex-shrink-0" />,
  };

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-80">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="toast-enter flex items-start gap-3 bg-white rounded-xl shadow-lg border border-slate-100 p-4"
        >
          {icons[t.type] || icons.info}
          <p className="text-sm text-slate-700 flex-1">{t.message}</p>
          <button onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))} className="text-slate-400 hover:text-slate-600">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

// ============================================================
// LOADING SPINNER
// ============================================================
export function Spinner({ size = 20 }) {
  return <Loader size={size} className="animate-spin text-primary-600" />;
}

// ============================================================
// EMPTY STATE - Hiển thị khi không có dữ liệu
// ============================================================
export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="text-5xl mb-4">{icon || '📭'}</div>
      <h3 className="text-slate-600 font-semibold text-lg mb-2">{title || 'Không có dữ liệu'}</h3>
      {description && <p className="text-slate-400 text-sm mb-4 max-w-sm">{description}</p>}
      {action}
    </div>
  );
}

// ============================================================
// STAT CARD - Card thống kê dashboard
// ============================================================
export function StatCard({ icon, label, value, color = 'blue', trend, onClick }) {
  const colorMap = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    red: 'bg-red-50 text-red-600',
    yellow: 'bg-amber-50 text-amber-600',
    purple: 'bg-purple-50 text-purple-600',
    orange: 'bg-orange-50 text-orange-600',
  };
  return (
    <div
      className={`card hover:shadow-md transition-all ${onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 mb-1">{label}</p>
          <p className="text-3xl font-bold text-slate-800">{value}</p>
          {trend && <p className="text-xs text-slate-400 mt-1">{trend}</p>}
        </div>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorMap[color]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// PAGE HEADER - Tiêu đề trang với breadcrumb
// ============================================================
export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{title}</h1>
        {subtitle && <p className="text-slate-500 text-sm mt-1">{subtitle}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}

// ============================================================
// PROGRESS BAR
// ============================================================
export function ProgressBar({ value, max, color = 'blue', showLabel = true }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const colorMap = { blue: 'bg-primary-500', green: 'bg-emerald-500', red: 'bg-red-500', yellow: 'bg-amber-500' };
  return (
    <div>
      <div className="progress-bar">
        <div className={`${colorMap[color]} h-full rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
      {showLabel && (
        <p className="text-xs text-slate-500 mt-1">{value}/{max} ({pct.toFixed(0)}%)</p>
      )}
    </div>
  );
}
