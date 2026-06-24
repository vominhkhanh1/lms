import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Eye, EyeOff, LogIn, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { showToast } from '../components/ui';
import { ROLE_LABELS, ROLE_COLORS } from '../data/database';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

// Cấu hình nhóm role: thứ tự hiển thị, emoji, màu
const GROUP_CONFIG = {
  admin:      { label: '🔧 Quản trị hệ thống', color: 'red',    emoji: '🔧' },
  principal:  { label: '🏛️ Hiệu trưởng',        color: 'purple', emoji: '🏛️' },
  hr:         { label: '👥 Nhân sự',             color: 'purple', emoji: '👥' },
  training:   { label: '📋 Phòng Đào tạo',       color: 'orange', emoji: '📋' },
  dept_head:  { label: '🎯 Trưởng bộ môn',       color: 'orange', emoji: '🎯' },
  lecturer:   { label: '👨‍🏫 Giảng viên',          color: 'green',  emoji: '👨‍🏫' },
  student:    { label: '🎓 Sinh viên',            color: 'blue',   emoji: '🎓' },
  accountant: { label: '💰 Kế toán',             color: 'green',  emoji: '💰' },
};

const GROUP_COLORS = {
  red:    'border-red-200 bg-red-50/50',
  purple: 'border-purple-200 bg-purple-50/50',
  orange: 'border-orange-200 bg-orange-50/50',
  green:  'border-green-200 bg-green-50/50',
  blue:   'border-blue-200 bg-blue-50/50',
};

const ROLE_ORDER = ['admin', 'principal', 'hr', 'training', 'dept_head', 'lecturer', 'student', 'accountant'];

export default function Login() {
  const [form, setForm]           = useState({ username: '', password: '' });
  const [showPass, setShowPass]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [openGroups, setOpenGroups] = useState({ 0: true });

  // Dữ liệu động từ API
  const [demoGroups, setDemoGroups]   = useState([]);
  const [stats, setStats]             = useState(null);
  const [loadingDemo, setLoadingDemo] = useState(true);

  const { login }  = useAuth();
  const navigate   = useNavigate();

  // Load danh sách tài khoản demo + stats từ DB
  useEffect(() => {
    (async () => {
      try {
        const res  = await fetch(`${BASE_URL}/auth/demo-accounts`);
        const data = await res.json();
        if (data.success) {
          // Nhóm theo role, theo thứ tự ROLE_ORDER
          const grouped = {};
          for (const u of data.users) {
            if (!grouped[u.role]) grouped[u.role] = [];
            grouped[u.role].push(u);
          }
          const groups = ROLE_ORDER
            .filter(r => grouped[r]?.length)
            .map(r => ({
              role:     r,
              ...GROUP_CONFIG[r],
              accounts: grouped[r],
            }));
          setDemoGroups(groups);
          setStats(data.stats);
        }
      } catch {
        // Nếu không load được, vẫn để form nhập tay hoạt động bình thường
      } finally {
        setLoadingDemo(false);
      }
    })();
  }, []);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!form.username || !form.password) {
      setError('Vui lòng nhập đầy đủ thông tin');
      return;
    }
    setLoading(true);
    setError('');
    const result = await login(form.username, form.password);
    setLoading(false);
    if (result.success) {
      showToast(`Chào mừng, ${result.user.fullName}! 👋`, 'success');
      navigate('/');
    } else {
      setError(result.message);
    }
  };

  const quickLogin = async (username) => {
    setLoading(true);
    setError('');
    const result = await login(username, '123456');
    setLoading(false);
    if (result.success) {
      showToast(`Chào mừng, ${result.user.fullName}! 👋`, 'success');
      navigate('/');
    } else {
      setError(result.message);
    }
  };

  const toggleGroup = (i) => {
    setOpenGroups(prev => ({ ...prev, [i]: !prev[i] }));
  };

  // Stats hiển thị bên trái — lấy từ DB nếu có, fallback về 0
  const displayStats = [
    { n: stats?.roles      ?? '…', l: 'Vai trò',   icon: '👥' },
    { n: stats?.users      ?? '…', l: 'Tài khoản', icon: '🔑' },
    { n: stats?.subjects   ?? '…', l: 'Môn học',   icon: '📚' },
    { n: stats?.classes    ?? '…', l: 'Lớp học',   icon: '🏫' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-900 via-primary-800 to-slate-900 flex items-center justify-center p-4">
      {/* Decoration circles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-primary-600/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-6 relative z-10">

        {/* ── LEFT: Giới thiệu hệ thống ───────────────────── */}
        <div className="hidden lg:flex flex-col justify-center text-white p-4">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-16 h-16 bg-primary-600 rounded-2xl flex items-center justify-center shadow-2xl">
              <GraduationCap size={36} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold">EduLMS</h1>
              <p className="text-primary-200 text-sm">Learning Management System</p>
            </div>
          </div>

          <h2 className="text-2xl font-semibold mb-3">Hệ thống Quản lý Học tập</h2>
          <p className="text-primary-200 text-sm leading-relaxed mb-8">
            Nền tảng quản lý giáo dục toàn diện với đầy đủ vai trò,
            workflow duyệt môn học, quản lý lớp học, thi trực tuyến
            và thông báo real-time.
          </p>

          {/* Stats động từ DB */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            {displayStats.map((s) => (
              <div key={s.l} className="bg-white/10 rounded-xl p-4 backdrop-blur-sm flex items-center gap-3">
                <span className="text-2xl">{s.icon}</span>
                <div>
                  <p className="text-2xl font-bold">{s.n}</p>
                  <p className="text-primary-200 text-xs">{s.l}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            {[
              '✅ Workflow duyệt môn học nhiều cấp',
              '🔔 Thông báo real-time khi SV đăng ký',
              '🛡️ Anti-cheat khi làm bài kiểm tra',
              '📊 Bảng điểm với Pass/Fail tự động',
              '📸 Upload ảnh đại diện',
            ].map((f) => (
              <p key={f} className="text-primary-100 text-sm">{f}</p>
            ))}
          </div>
        </div>

        {/* ── RIGHT: Form đăng nhập ────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="bg-gradient-to-r from-primary-600 to-primary-700 px-6 py-5 text-white flex-shrink-0">
            <div className="flex items-center gap-3 lg:hidden mb-3">
              <GraduationCap size={24} />
              <span className="text-xl font-bold">EduLMS</span>
            </div>
            <h3 className="text-xl font-bold">Đăng nhập hệ thống</h3>
            <p className="text-primary-100 text-xs mt-1">Chọn tài khoản demo bên dưới để trải nghiệm nhanh</p>
          </div>

          <div className="overflow-y-auto flex-1 p-5">
            {/* Form nhập tay */}
            <form onSubmit={handleSubmit} className="space-y-3 mb-5">
              <div className="form-group !mb-0">
                <label className="form-label">Tên đăng nhập</label>
                <input
                  className="form-input"
                  placeholder="Nhập username..."
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  autoComplete="username"
                />
              </div>
              <div className="form-group !mb-0">
                <label className="form-label">Mật khẩu</label>
                <div className="relative">
                  <input
                    className="form-input pr-10"
                    type={showPass ? 'text' : 'password'}
                    placeholder="123456"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-red-600 text-sm">
                  ⚠️ {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full justify-center py-2.5"
              >
                {loading
                  ? <Loader2 size={16} className="animate-spin" />
                  : <LogIn size={16} />
                }
                {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs text-slate-400 font-medium">HOẶC CHỌN NHANH</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {/* Tài khoản demo động từ DB */}
            {loadingDemo ? (
              <div className="flex items-center justify-center py-8 text-slate-400 gap-2">
                <Loader2 size={16} className="animate-spin" />
                <span className="text-sm">Đang tải danh sách tài khoản...</span>
              </div>
            ) : demoGroups.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-sm">
                Không thể tải danh sách tài khoản.<br />
                Vui lòng nhập tay ở trên.
              </div>
            ) : (
              <div className="space-y-2">
                {demoGroups.map((group, gi) => (
                  <div
                    key={group.role}
                    className={`border rounded-xl overflow-hidden ${GROUP_COLORS[group.color]}`}
                  >
                    <button
                      onClick={() => toggleGroup(gi)}
                      className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-black/5 transition-colors"
                    >
                      <span className="text-sm font-semibold text-slate-700">{group.label}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">{group.accounts.length} tài khoản</span>
                        {openGroups[gi]
                          ? <ChevronUp size={14} className="text-slate-400" />
                          : <ChevronDown size={14} className="text-slate-400" />
                        }
                      </div>
                    </button>

                    {openGroups[gi] && (
                      <div className="border-t border-slate-200 bg-white/60 divide-y divide-slate-100">
                        {group.accounts.map((acc) => (
                          <button
                            key={acc.username}
                            onClick={() => quickLogin(acc.username)}
                            disabled={loading}
                            className="w-full flex items-center gap-3 px-3 py-2 hover:bg-primary-50 transition-colors text-left group disabled:opacity-50"
                          >
                            <span className="text-base w-6 text-center flex-shrink-0">{group.emoji}</span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-slate-700 group-hover:text-primary-700 truncate">
                                {acc.full_name}
                              </p>
                              <p className="text-xs text-slate-400 font-mono">@{acc.username}</p>
                            </div>
                            <span className={`${ROLE_COLORS[acc.role]} text-xs flex-shrink-0`}>
                              {ROLE_LABELS[acc.role]}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <p className="text-center text-xs text-slate-400 mt-4">
              🔑 Tất cả mật khẩu demo: <strong className="font-mono text-slate-600">123456</strong>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
