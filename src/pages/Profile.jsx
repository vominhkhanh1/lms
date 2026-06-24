// ============================================================
// PROFILE PAGE - Hồ sơ cá nhân
// Chức năng: Xem/sửa thông tin, upload ảnh đại diện, đổi mật khẩu
// ============================================================

import { useState } from 'react';
import { User, Lock, Camera, Save, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { ImageUpload, Avatar, RoleBadge, StatusBadge, showToast, PageHeader } from '../components/ui';
import { ROLE_LABELS } from '../data/database';

export default function Profile() {
  const { currentUser, updateProfile, changePassword } = useAuth();
  const { updateAvatar } = useData();

  // Tab hiện tại: 'info' | 'password'
  const [tab, setTab] = useState('info');

  // Form thông tin
  const [info, setInfo] = useState({
    fullName: currentUser?.fullName || '',
    email: currentUser?.email || '',
    phone: currentUser?.phone || '',
    department: currentUser?.department || '',
  });

  // Form đổi mật khẩu
  const [pwForm, setPwForm] = useState({ old: '', newPass: '', confirm: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Xử lý lưu thông tin
  const handleSaveInfo = async (e) => {
    e.preventDefault();
    if (!info.fullName.trim()) {
      showToast('Họ tên không được để trống', 'error');
      return;
    }
    setSaving(true);
    const result = await updateProfile(currentUser.id, info);
    setSaving(false);
    if (result.success) {
      showToast('Cập nhật thông tin thành công!', 'success');
    } else {
      showToast(result.message || 'Cập nhật thất bại', 'error');
    }
  };

  // Xử lý đổi mật khẩu
  const handleChangePassword = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!pwForm.old) errors.old = 'Nhập mật khẩu cũ';
    if (!pwForm.newPass) errors.newPass = 'Nhập mật khẩu mới';
    else if (pwForm.newPass.length < 6) errors.newPass = 'Tối thiểu 6 ký tự';
    if (pwForm.newPass !== pwForm.confirm) errors.confirm = 'Mật khẩu xác nhận không khớp';
    if (Object.keys(errors).length > 0) { setPwErrors(errors); return; }

    setSaving(true);
    const result = await changePassword(currentUser.id, pwForm.old, pwForm.newPass);
    setSaving(false);
    if (result.success) {
      showToast(result.message, 'success');
      setPwForm({ old: '', newPass: '', confirm: '' });
      setPwErrors({});
    } else {
      setPwErrors({ old: result.message });
    }
  };

  // Xử lý upload ảnh
  const handleAvatarChange = async (base64) => {
    const result = await updateAvatar(currentUser.id, base64);
    if (result.success) showToast('Cập nhật ảnh đại diện thành công!', 'success');
    else showToast(result.message || 'Cập nhật ảnh thất bại', 'error');
  };

  return (
    <div>
      <PageHeader title="Hồ sơ cá nhân" subtitle="Quản lý thông tin tài khoản của bạn" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT: Avatar + thông tin cơ bản */}
        <div className="space-y-4">
          <div className="card text-center">
            {/* Avatar lớn */}
            <div className="flex justify-center mb-4 relative">
              <div className="relative">
                <Avatar user={currentUser} size="xl" />
                {/* Nút camera overlay */}
                <label className="absolute bottom-0 right-0 w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center cursor-pointer hover:bg-primary-700 shadow-lg border-2 border-white">
                  <Camera size={14} className="text-white" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (ev) => handleAvatarChange(ev.target.result);
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <h3 className="font-bold text-slate-800 text-lg">{currentUser?.fullName}</h3>
            <p className="text-slate-500 text-sm mb-3">{currentUser?.email}</p>
            <div className="flex justify-center gap-2 flex-wrap">
              <RoleBadge role={currentUser?.role} />
              <StatusBadge status={currentUser?.status} />
            </div>

            {/* Thông tin phụ */}
            <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-left">
              {currentUser?.studentId && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Mã SV</span>
                  <span className="font-medium text-slate-700">{currentUser.studentId}</span>
                </div>
              )}
              {currentUser?.course && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Ngành</span>
                  <span className="font-medium text-slate-700">{currentUser.course}</span>
                </div>
              )}
              {currentUser?.department && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Đơn vị</span>
                  <span className="font-medium text-slate-700">{currentUser.department}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Tài khoản</span>
                <span className="font-medium text-slate-700">@{currentUser?.username}</span>
              </div>
            </div>
          </div>

          {/* Upload ảnh riêng */}
          <div className="card">
            <h4 className="font-semibold text-slate-700 mb-3">Thay ảnh đại diện</h4>
            <ImageUpload
              value={currentUser?.avatar}
              onChange={handleAvatarChange}
              label=""
            />
          </div>
        </div>

        {/* RIGHT: Tabs chỉnh sửa */}
        <div className="lg:col-span-2">
          {/* Tab header */}
          <div className="flex gap-1 mb-4 bg-slate-100 rounded-xl p-1">
            <button
              onClick={() => setTab('info')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === 'info' ? 'bg-white shadow-sm text-primary-600' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <User size={16} /> Thông tin cá nhân
            </button>
            <button
              onClick={() => setTab('password')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === 'password' ? 'bg-white shadow-sm text-primary-600' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Lock size={16} /> Đổi mật khẩu
            </button>
          </div>

          {/* Tab: Thông tin */}
          {tab === 'info' && (
            <div className="card">
              <form onSubmit={handleSaveInfo}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="form-group sm:col-span-2">
                    <label className="form-label">Họ và tên <span className="text-red-500">*</span></label>
                    <input
                      className="form-input"
                      value={info.fullName}
                      onChange={(e) => setInfo({ ...info, fullName: e.target.value })}
                      placeholder="Nhập họ và tên..."
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input
                      className="form-input"
                      type="email"
                      value={info.email}
                      onChange={(e) => setInfo({ ...info, email: e.target.value })}
                      placeholder="email@example.com"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Số điện thoại</label>
                    <input
                      className="form-input"
                      value={info.phone}
                      onChange={(e) => setInfo({ ...info, phone: e.target.value })}
                      placeholder="0901234567"
                    />
                  </div>
                  <div className="form-group sm:col-span-2">
                    <label className="form-label">Đơn vị / Khoa</label>
                    <input
                      className="form-input"
                      value={info.department}
                      onChange={(e) => setInfo({ ...info, department: e.target.value })}
                      placeholder="Tên đơn vị..."
                    />
                  </div>

                  {/* Thông tin readonly */}
                  <div className="form-group">
                    <label className="form-label">Tên đăng nhập</label>
                    <input className="form-input bg-slate-50 cursor-not-allowed" value={currentUser?.username} readOnly />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Vai trò</label>
                    <input className="form-input bg-slate-50 cursor-not-allowed" value={ROLE_LABELS[currentUser?.role]} readOnly />
                  </div>
                </div>

                <div className="flex justify-end mt-2">
                  <button type="submit" className="btn-primary" disabled={saving}>
                    <Save size={16} /> {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Tab: Đổi mật khẩu */}
          {tab === 'password' && (
            <div className="card">
              <div className="flex items-center gap-3 mb-6 p-4 bg-amber-50 rounded-xl border border-amber-200">
                <Shield size={20} className="text-amber-600 flex-shrink-0" />
                <p className="text-sm text-amber-700">
                  Mật khẩu cần tối thiểu 6 ký tự. Không chia sẻ mật khẩu với người khác.
                </p>
              </div>

              <form onSubmit={handleChangePassword} className="space-y-4 max-w-sm">
                <div className="form-group">
                  <label className="form-label">Mật khẩu hiện tại <span className="text-red-500">*</span></label>
                  <input
                    type="password"
                    className={`form-input ${pwErrors.old ? 'border-red-400' : ''}`}
                    value={pwForm.old}
                    onChange={(e) => setPwForm({ ...pwForm, old: e.target.value })}
                    placeholder="Nhập mật khẩu hiện tại..."
                  />
                  {pwErrors.old && <p className="form-error">{pwErrors.old}</p>}
                </div>

                <div className="form-group">
                  <label className="form-label">Mật khẩu mới <span className="text-red-500">*</span></label>
                  <input
                    type="password"
                    className={`form-input ${pwErrors.newPass ? 'border-red-400' : ''}`}
                    value={pwForm.newPass}
                    onChange={(e) => setPwForm({ ...pwForm, newPass: e.target.value })}
                    placeholder="Tối thiểu 6 ký tự..."
                  />
                  {pwErrors.newPass && <p className="form-error">{pwErrors.newPass}</p>}
                </div>

                <div className="form-group">
                  <label className="form-label">Xác nhận mật khẩu mới <span className="text-red-500">*</span></label>
                  <input
                    type="password"
                    className={`form-input ${pwErrors.confirm ? 'border-red-400' : ''}`}
                    value={pwForm.confirm}
                    onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })}
                    placeholder="Nhập lại mật khẩu mới..."
                  />
                  {pwErrors.confirm && <p className="form-error">{pwErrors.confirm}</p>}
                </div>

                <button type="submit" className="btn-primary" disabled={saving}>
                  <Lock size={16} /> {saving ? 'Đang đổi...' : 'Đổi mật khẩu'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
