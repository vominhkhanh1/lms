// ============================================================
// ADMIN / HR USER MANAGEMENT PAGE
// Admin: tạo Admin, Hiệu Trưởng, HR
// HR: tạo Phòng ĐT, Trưởng BM, Giảng Viên, Sinh Viên
// ============================================================

import { useState, useMemo } from 'react';
import {
  Users, Plus, Search, Edit2, Trash2, Lock, Unlock,
  UserCheck, Filter, Download,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import {
  Modal, ConfirmDialog, Avatar, RoleBadge, StatusBadge,
  ImageUpload, showToast, PageHeader, StatCard, EmptyState,
} from '../components/ui';
import { ROLE_LABELS, ROLES } from '../data/database';

// Quyền tạo user theo role người dùng hiện tại
const CREATABLE_ROLES = {
  admin: ['principal', 'hr'],  // Admin tạo Hiệu Trưởng và HR
  hr: ['training', 'depthead', 'lecturer', 'student'], // HR tạo phần còn lại
};

// Tất cả role có thể xem (admin xem tất cả, hr xem role mình quản lý)
const VIEWABLE_ROLES = {
  admin: ['admin', 'hr', 'principal'],
  hr: ['training', 'depthead', 'lecturer', 'student'],
};

// ============================================================
// FORM TẠO / CHỈNH SỬA USER
// ============================================================
function UserForm({ initial, allowedRoles, onSave, onClose }) {
  const [form, setForm] = useState({
    fullName: '', username: '', email: '', phone: '',
    password: '123456', role: allowedRoles[0] || '',
    department: '', studentId: '', course: '',
    avatar: null,
    ...initial,
  });
  const [errors, setErrors] = useState({});
  const isEdit = !!initial?.id;

  const validate = () => {
    const e = {};
    if (!form.fullName.trim()) e.fullName = 'Nhập họ tên';
    if (!form.username.trim()) e.username = 'Nhập tên đăng nhập';
    if (!isEdit && !form.password) e.password = 'Nhập mật khẩu';
    if (!form.email.trim()) e.email = 'Nhập email';
    if (!form.role) e.role = 'Chọn vai trò';
    return e;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    onSave(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Avatar */}
      <ImageUpload value={form.avatar} onChange={(v) => setForm({ ...form, avatar: v })} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="form-group sm:col-span-2">
          <label className="form-label">Họ và tên *</label>
          <input
            className={`form-input ${errors.fullName ? 'border-red-400' : ''}`}
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder="Nguyễn Văn A"
          />
          {errors.fullName && <p className="form-error">{errors.fullName}</p>}
        </div>

        <div className="form-group">
          <label className="form-label">Tên đăng nhập *</label>
          <input
            className={`form-input ${errors.username ? 'border-red-400' : ''} ${isEdit ? 'bg-slate-50' : ''}`}
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            placeholder="username123"
            readOnly={isEdit}
          />
          {errors.username && <p className="form-error">{errors.username}</p>}
        </div>

        <div className="form-group">
          <label className="form-label">Vai trò *</label>
          <select
            className={`form-select ${errors.role ? 'border-red-400' : ''}`}
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            {allowedRoles.map((r) => (
              <option key={r} value={r}>{ROLE_LABELS[r]}</option>
            ))}
          </select>
          {errors.role && <p className="form-error">{errors.role}</p>}
        </div>

        <div className="form-group">
          <label className="form-label">Email *</label>
          <input
            className={`form-input ${errors.email ? 'border-red-400' : ''}`}
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="email@lms.edu.vn"
          />
          {errors.email && <p className="form-error">{errors.email}</p>}
        </div>

        <div className="form-group">
          <label className="form-label">Số điện thoại</label>
          <input
            className="form-input"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="0901234567"
          />
        </div>

        <div className="form-group sm:col-span-2">
          <label className="form-label">Đơn vị / Khoa</label>
          <input
            className="form-input"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            placeholder="Khoa CNTT, Phòng Đào Tạo..."
          />
        </div>

        {/* Sinh viên: thêm mã SV và ngành */}
        {form.role === 'student' && (
          <>
            <div className="form-group">
              <label className="form-label">Mã sinh viên</label>
              <input
                className="form-input"
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                placeholder="SV2024001"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Ngành học</label>
              <input
                className="form-input"
                value={form.course}
                onChange={(e) => setForm({ ...form, course: e.target.value })}
                placeholder="Công Nghệ Thông Tin"
              />
            </div>
          </>
        )}

        {/* Mật khẩu (chỉ khi tạo mới) */}
        {!isEdit && (
          <div className="form-group sm:col-span-2">
            <label className="form-label">Mật khẩu *</label>
            <input
              className={`form-input ${errors.password ? 'border-red-400' : ''}`}
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Tối thiểu 6 ký tự"
            />
            {errors.password && <p className="form-error">{errors.password}</p>}
            <p className="text-xs text-slate-400 mt-1">Mặc định: 123456</p>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="btn-outline">Hủy</button>
        <button type="submit" className="btn-primary">
          {isEdit ? '💾 Lưu thay đổi' : '➕ Tạo tài khoản'}
        </button>
      </div>
    </form>
  );
}

// ============================================================
// MAIN COMPONENT
// ============================================================
export default function UserManagement() {
  const { currentUser } = useAuth();
  const { db, createUser, updateUser, deleteUser, updateAvatar } = useData();

  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Modal states
  const [createModal, setCreateModal] = useState(false);
  const [editModal, setEditModal] = useState(null); // user object
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [toggleConfirm, setToggleConfirm] = useState(null);

  const myRole = currentUser?.role;
  const allowedCreate = CREATABLE_ROLES[myRole] || [];
  const viewableRoles = VIEWABLE_ROLES[myRole] || [];

  // Lọc danh sách user hiển thị
  const users = useMemo(() => {
    return db.users.filter((u) => {
      // Chỉ thấy user trong phạm vi role
      if (!viewableRoles.includes(u.role)) return false;
      // Tìm kiếm
      if (search) {
        const q = search.toLowerCase();
        if (
          !u.fullName.toLowerCase().includes(q) &&
          !u.username.toLowerCase().includes(q) &&
          !u.email.toLowerCase().includes(q)
        )
          return false;
      }
      // Filter role
      if (filterRole !== 'all' && u.role !== filterRole) return false;
      // Filter status
      if (filterStatus !== 'all' && u.status !== filterStatus) return false;
      return true;
    });
  }, [db.users, search, filterRole, filterStatus, viewableRoles]);

  // Thống kê
  const stats = useMemo(() => {
    const visible = db.users.filter((u) => viewableRoles.includes(u.role));
    return {
      total: visible.length,
      active: visible.filter((u) => u.status === 'active').length,
      inactive: visible.filter((u) => u.status === 'inactive').length,
    };
  }, [db.users, viewableRoles]);

  const handleCreate = async (form) => {
    const result = await createUser(form);
    if (!result.success) {
      showToast(result.message || 'Tạo tài khoản thất bại', 'error');
      return;
    }
    setCreateModal(false);
    showToast(`Tạo tài khoản "${form.fullName}" thành công!`, 'success');
  };

  const handleEdit = async (form) => {
    const result = await updateUser(form.id, form);
    if (!result.success) {
      showToast(result.message || 'Cập nhật thất bại', 'error');
      return;
    }
    if (form.avatar !== editModal?.avatar) await updateAvatar(form.id, form.avatar);
    setEditModal(null);
    showToast('Cập nhật tài khoản thành công!', 'success');
  };

  const handleDelete = async (user) => {
    const result = await deleteUser(user.id);
    if (result.success) showToast(`Đã vô hiệu hóa tài khoản "${user.fullName}"`, 'warning');
    else showToast(result.message || 'Thao tác thất bại', 'error');
  };

  const handleToggle = async (user) => {
    const result = await updateUser(user.id, { status: user.status === 'active' ? 'inactive' : 'active' });
    if (!result.success) { showToast(result.message || 'Thao tác thất bại', 'error'); return; }
    showToast(
      user.status === 'active'
        ? `Đã khóa tài khoản "${user.fullName}"`
        : `Đã mở khóa tài khoản "${user.fullName}"`,
      'info'
    );
  };

  const title = myRole === 'admin' ? 'Quản lý Admin & Hiệu Trưởng' : 'Quản lý Nhân Sự';

  return (
    <div>
      <PageHeader title={title} subtitle={`Quản lý ${stats.total} tài khoản trong phạm vi phụ trách`}>
        <button onClick={() => setCreateModal(true)} className="btn-primary">
          <Plus size={16} /> Tạo tài khoản
        </button>
      </PageHeader>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard icon={<Users size={22} />} label="Tổng tài khoản" value={stats.total} color="blue" />
        <StatCard icon={<UserCheck size={22} />} label="Đang hoạt động" value={stats.active} color="green" />
        <StatCard icon={<Lock size={22} />} label="Đã khóa" value={stats.inactive} color="red" />
      </div>

      {/* Filters */}
      <div className="card mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="form-input pl-9"
              placeholder="Tìm kiếm tên, username, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="form-select w-full sm:w-44"
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
          >
            <option value="all">Tất cả vai trò</option>
            {viewableRoles.map((r) => (
              <option key={r} value={r}>{ROLE_LABELS[r]}</option>
            ))}
          </select>
          <select
            className="form-select w-full sm:w-40"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Hoạt động</option>
            <option value="inactive">Đã khóa</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        {users.length === 0 ? (
          <EmptyState icon="👤" title="Không tìm thấy tài khoản" description="Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Tên đăng nhập</th>
                  <th>Vai trò</th>
                  <th>Đơn vị</th>
                  <th>Trạng thái</th>
                  <th className="text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar user={u} size="sm" />
                        <div>
                          <p className="font-medium text-slate-800">{u.fullName}</p>
                          <p className="text-xs text-slate-400">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="font-mono text-sm text-slate-600">@{u.username}</td>
                    <td><RoleBadge role={u.role} /></td>
                    <td className="text-slate-500 text-sm">{u.department || '—'}</td>
                    <td><StatusBadge status={u.status} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Nút sửa */}
                        <button
                          onClick={() => setEditModal(u)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-primary-600"
                          title="Chỉnh sửa"
                        >
                          <Edit2 size={15} />
                        </button>
                        {/* Nút khóa/mở */}
                        <button
                          onClick={() => setToggleConfirm(u)}
                          className={`p-1.5 rounded-lg hover:bg-slate-100 ${u.status === 'active' ? 'text-amber-500 hover:text-amber-700' : 'text-green-500 hover:text-green-700'}`}
                          title={u.status === 'active' ? 'Khóa tài khoản' : 'Mở khóa'}
                        >
                          {u.status === 'active' ? <Lock size={15} /> : <Unlock size={15} />}
                        </button>
                        {/* Nút xóa */}
                        <button
                          onClick={() => setDeleteConfirm(u)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 hover:text-red-600"
                          title="Vô hiệu hóa"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-slate-400 mt-3">Hiển thị {users.length} / {stats.total} tài khoản</p>
      </div>

      {/* MODAL: Tạo mới */}
      <Modal isOpen={createModal} onClose={() => setCreateModal(false)} title="➕ Tạo tài khoản mới" size="lg">
        <UserForm allowedRoles={allowedCreate} onSave={handleCreate} onClose={() => setCreateModal(false)} />
      </Modal>

      {/* MODAL: Chỉnh sửa */}
      <Modal isOpen={!!editModal} onClose={() => setEditModal(null)} title="✏️ Chỉnh sửa tài khoản" size="lg">
        {editModal && (
          <UserForm
            initial={editModal}
            allowedRoles={[editModal.role]}
            onSave={handleEdit}
            onClose={() => setEditModal(null)}
          />
        )}
      </Modal>

      {/* Confirm: Xóa */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => handleDelete(deleteConfirm)}
        title="Vô hiệu hóa tài khoản?"
        message={`Tài khoản "${deleteConfirm?.fullName}" sẽ bị vô hiệu hóa (không thể đăng nhập). Dữ liệu liên quan vẫn được giữ lại.`}
        type="warning"
      />

      {/* Confirm: Toggle */}
      <ConfirmDialog
        isOpen={!!toggleConfirm}
        onClose={() => setToggleConfirm(null)}
        onConfirm={() => handleToggle(toggleConfirm)}
        title={toggleConfirm?.status === 'active' ? 'Khóa tài khoản?' : 'Mở khóa tài khoản?'}
        message={
          toggleConfirm?.status === 'active'
            ? `Tài khoản "${toggleConfirm?.fullName}" sẽ không thể đăng nhập.`
            : `Cho phép "${toggleConfirm?.fullName}" đăng nhập trở lại.`
        }
        type={toggleConfirm?.status === 'active' ? 'danger' : 'info'}
      />
    </div>
  );
}
