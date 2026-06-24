// ============================================================
// LAYOUT COMPONENTS
// Sidebar: điều hướng theo role
// Header: thanh trên với notification bell
// NotificationPanel: dropdown thông báo real-time
// ============================================================

import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, BookOpen, GraduationCap, ClipboardList,
  Bell, LogOut, User, Settings, ChevronDown, Menu, X,
  CheckCircle, BookMarked, Award, ClipboardCheck, MessageSquare,
  ChevronRight, School, FileText, UserCheck, Layers, BarChart2,
  AlertTriangle, Info, RotateCcw, Home, Calendar,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { Avatar } from './ui';
import { ROLE_LABELS } from '../data/database';

// ============================================================
// MENU theo từng role
// ============================================================
const MENUS = {
  admin: [
    { path: '/', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
    { path: '/quan-ly-tai-khoan', icon: <Users size={18} />, label: 'Quản lý tài khoản' },
    { path: '/thong-bao', icon: <MessageSquare size={18} />, label: 'Thông báo' },
    { path: '/bao-cao', icon: <BarChart2 size={18} />, label: 'Báo cáo tổng quan' },
  ],
  hr: [
    { path: '/', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
    { path: '/quan-ly-tai-khoan', icon: <Users size={18} />, label: 'Quản lý nhân sự' },
    { path: '/thong-bao', icon: <MessageSquare size={18} />, label: 'Thông báo' },
  ],
  principal: [
    { path: '/', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
    { path: '/phe-duyet', icon: <CheckCircle size={18} />, label: 'Phê duyệt' },
    { path: '/thong-bao', icon: <MessageSquare size={18} />, label: 'Thông báo' },
  ],
  training: [
    { path: '/', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
    { path: '/mon-hoc', icon: <BookOpen size={18} />, label: 'Quản lý Môn học' },
    { path: '/lop-hoc', icon: <School size={18} />, label: 'Quản lý Lớp học' },
    { path: '/de-xuat', icon: <ClipboardList size={18} />, label: 'Đề xuất mở lớp' },
    { path: '/thong-bao', icon: <MessageSquare size={18} />, label: 'Thông báo' },
  ],
  depthead: [
    { path: '/', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
    { path: '/de-xuat', icon: <FileText size={18} />, label: 'Gửi đề xuất' },
    { path: '/lop-cua-toi', icon: <Layers size={18} />, label: 'Lớp học của tôi' },
    { path: '/phan-cong-giang-vien', icon: <UserCheck size={18} />, label: 'Phân công GV' },
    { path: '/thong-bao', icon: <MessageSquare size={18} />, label: 'Thông báo' },
  ],
  lecturer: [
    { path: '/', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
    { path: '/lop-cua-toi', icon: <BookMarked size={18} />, label: 'Lớp giảng dạy' },
    { path: '/thong-bao', icon: <MessageSquare size={18} />, label: 'Thông báo' },
  ],
  student: [
    { path: '/', icon: <Home size={18} />, label: 'Trang chủ' },
    { path: '/dang-ky-hoc-phan', icon: <ClipboardList size={18} />, label: 'Đăng ký học phần' },
    { path: '/lop-cua-toi', icon: <BookOpen size={18} />, label: 'Lớp học của tôi' },
    { path: '/lich-hoc', icon: <Calendar size={18} />, label: 'Lịch học' },
    { path: '/bang-diem', icon: <Award size={18} />, label: 'Bảng điểm' },
    { path: '/thong-bao', icon: <MessageSquare size={18} />, label: 'Thông báo' },
  ],
};

// ============================================================
// NOTIFICATION PANEL - Dropdown thông báo
// ============================================================
function NotificationPanel({ userId, onClose }) {
  const { getUserNotifications, markRead, markAllRead } = useData();
  const notifications = getUserNotifications(userId);
  const unread = notifications.filter((n) => !n.isRead);

  const typeIcons = {
    enrollment: '🎓',
    enrollment_confirm: '✅',
    unenroll: '⚠️',
    approval_needed: '📋',
    approved: '✅',
    rejected: '❌',
    proposal: '📝',
    assignment: '📚',
    new_lesson: '📖',
    new_exam: '📝',
    exam_submitted: '📊',
    info: 'ℹ️',
  };

  const formatTime = (isoStr) => {
    const d = new Date(isoStr);
    const now = new Date();
    const diff = Math.floor((now - d) / 1000);
    if (diff < 60) return 'Vừa xong';
    if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
    return d.toLocaleDateString('vi-VN');
  };

  return (
    <div className="absolute right-0 top-12 w-96 bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-800">Thông báo</span>
          {unread.length > 0 && (
            <span className="badge badge-red text-xs">{unread.length} mới</span>
          )}
        </div>
        {unread.length > 0 && (
          <button
            onClick={() => markAllRead(userId)}
            className="text-xs text-primary-600 hover:underline"
          >
            Đánh dấu tất cả đã đọc
          </button>
        )}
      </div>

      {/* List */}
      <div className="max-h-96 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Bell size={40} className="mx-auto mb-2 opacity-30" />
            <p className="text-sm">Không có thông báo</p>
          </div>
        ) : (
          notifications.slice(0, 20).map((n) => (
            <div
              key={n.id}
              className={`px-4 py-3 border-b border-slate-50 hover:bg-slate-50 cursor-pointer transition-colors ${!n.isRead ? 'bg-blue-50/50' : ''}`}
              onClick={() => markRead(n.id)}
            >
              <div className="flex gap-3">
                <span className="text-xl flex-shrink-0 mt-0.5">{typeIcons[n.type] || 'ℹ️'}</span>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${!n.isRead ? 'text-slate-800 font-medium' : 'text-slate-600'} leading-snug`}>
                    {n.message}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">{formatTime(n.createdAt)}</p>
                </div>
                {!n.isRead && (
                  <div className="w-2 h-2 rounded-full bg-primary-500 flex-shrink-0 mt-2 notif-dot" />
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ============================================================
// HEADER - Thanh trên cùng
// ============================================================
function Header({ onMenuToggle }) {
  const { currentUser, logout } = useAuth();
  const { getUserNotifications } = useData();
  const [showNotif, setShowNotif] = useState(false);
  const [showUser, setShowUser] = useState(false);
  const navigate = useNavigate();
  const notifRef = useRef(null);
  const userRef = useRef(null);

  const notifications = getUserNotifications(currentUser?.id || 0);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // Đóng dropdown khi click bên ngoài
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotif(false);
      if (userRef.current && !userRef.current.contains(e.target)) setShowUser(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/dang-nhap');
  };

  return (
    <header className="h-16 bg-white border-b border-slate-100 flex items-center justify-between px-4 lg:px-6 sticky top-0 z-40">
      {/* Left: Nút menu mobile */}
      <button
        onClick={onMenuToggle}
        className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-500"
      >
        <Menu size={20} />
      </button>

      {/* Center: Tên hệ thống (mobile) */}
      <div className="lg:hidden flex items-center gap-2">
        <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
          <GraduationCap size={18} className="text-white" />
        </div>
        <span className="font-bold text-slate-800 text-sm">EduLMS</span>
      </div>

      {/* Right: Notifications + User */}
      <div className="ml-auto flex items-center gap-2">
        {/* Notification Bell */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => { setShowNotif(!showNotif); setShowUser(false); }}
            className="relative p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors"
          >
            <Bell size={20} />
            {/* Badge số thông báo chưa đọc - CẬP NHẬT REAL-TIME */}
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold px-1 notif-dot">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
          {showNotif && (
            <NotificationPanel
              userId={currentUser?.id}
              onClose={() => setShowNotif(false)}
            />
          )}
        </div>

        {/* User Menu */}
        <div ref={userRef} className="relative">
          <button
            onClick={() => { setShowUser(!showUser); setShowNotif(false); }}
            className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <Avatar user={currentUser} size="sm" />
            <div className="hidden sm:block text-left">
              <p className="text-sm font-medium text-slate-800 leading-none">{currentUser?.fullName}</p>
              <p className="text-xs text-slate-400 mt-0.5">{ROLE_LABELS[currentUser?.role]}</p>
            </div>
            <ChevronDown size={14} className="text-slate-400 hidden sm:block" />
          </button>

          {showUser && (
            <div className="absolute right-0 top-12 w-56 bg-white rounded-xl shadow-xl border border-slate-100 z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="font-medium text-slate-800 text-sm">{currentUser?.fullName}</p>
                <p className="text-xs text-slate-400">{currentUser?.email}</p>
              </div>
              <div className="py-1">
                <button
                  onClick={() => { navigate('/ho-so'); setShowUser(false); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 text-slate-700 text-sm"
                >
                  <User size={16} /> Hồ sơ cá nhân
                </button>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-red-50 text-red-600 text-sm"
                >
                  <LogOut size={16} /> Đăng xuất
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

// ============================================================
// SIDEBAR - Điều hướng bên trái
// ============================================================
function Sidebar({ isOpen, onClose }) {
  const { currentUser } = useAuth();
  const location = useLocation();
  const menus = MENUS[currentUser?.role] || [];

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={onClose} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-sidebar flex flex-col transition-transform duration-300 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-primary-600 rounded-xl flex items-center justify-center shadow-lg">
              <GraduationCap size={20} className="text-white" />
            </div>
            <div>
              <p className="text-white font-bold text-base leading-none">EduLMS</p>
              <p className="text-slate-400 text-xs">Learning Platform</p>
            </div>
          </div>
          {/* Nút đóng (mobile) */}
          <button onClick={onClose} className="lg:hidden p-1 text-slate-400 hover:text-white">
            <X size={18} />
          </button>
        </div>

        {/* User info compact */}
        <div className="px-4 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <Avatar user={currentUser} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm font-medium truncate">{currentUser?.fullName}</p>
              <p className="text-slate-400 text-xs truncate">{ROLE_LABELS[currentUser?.role]}</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider px-3 mb-3">
            Menu chính
          </p>
          {menus.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={`nav-link ${isActive ? 'active' : ''}`}
              >
                {item.icon}
                <span>{item.label}</span>
                {isActive && <ChevronRight size={14} className="ml-auto" />}
              </Link>
            );
          })}
        </nav>

        {/* Version footer */}
        <div className="px-4 py-3 border-t border-white/10">
          <p className="text-slate-500 text-xs text-center">EduLMS v1.0 • 2024</p>
        </div>
      </aside>
    </>
  );
}

// ============================================================
// MAIN LAYOUT - Wrap toàn bộ app sau login
// ============================================================
export function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header onMenuToggle={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 lg:p-6 max-w-7xl mx-auto page-fade">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
