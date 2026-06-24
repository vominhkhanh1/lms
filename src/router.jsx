// ============================================================
// router.jsx - Định nghĩa tất cả routes của ứng dụng
// ============================================================
// Tách router ra file riêng theo best practice:
// App.jsx chỉ chứa Providers
// router.jsx chứa toàn bộ routing logic
// ============================================================

import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { Layout } from './components/Layout';

// Pages - Auth
import Login from './pages/Login';

// Pages - Chung
import Profile       from './pages/Profile';
import Announcements from './pages/Announcements';
import Schedule      from './pages/Schedule';

// Pages - Admin & HR
import UserManagement from './pages/UserManagement';

// Pages - Dashboard (tự động chọn theo role)
import {
  AdminDashboard, HRDashboard, PrincipalDashboard,
  TrainingDashboard, DeptHeadDashboard, LecturerDashboard,
  StudentDashboard, ReportsPage,
} from './pages/Dashboard';

// Pages - Hiệu Trưởng
import Approvals from './pages/principal/Approvals';

// Pages - Phòng Đào Tạo (xuất từ 1 file index)
import {
  SubjectManagement,
  ClassManagement,
  TrainingProposals,
} from './pages/training/index';

// Pages - Trưởng Bộ Môn (folder dept-head)
import {
  DeptHeadProposals,
  DeptHeadMyClasses,
  LecturerAssignment,
} from './pages/dept-head/index';

// Pages - Giảng Viên
import { LecturerMyClasses } from './pages/lecturer/index';

// Pages - Sinh Viên
import {
  ClassRegistration,
  StudentMyClasses,
  StudentGrades,
} from './pages/student/index';

// ============================================================
// ProtectedRoute - Bảo vệ route theo đăng nhập + role
// ============================================================
function ProtectedRoute({ children, roles }) {
  const { currentUser } = useAuth();
  const location = useLocation();

  // Chưa đăng nhập → redirect /dang-nhap
  if (!currentUser) {
    return <Navigate to="/dang-nhap" state={{ from: location }} replace />;
  }
  // Sai quyền → về dashboard
  if (roles && !roles.includes(currentUser.role)) {
    return <Navigate to="/" replace />;
  }
  return <Layout>{children}</Layout>;
}

// ============================================================
// DashboardPage - Tự chọn Dashboard theo role
// ============================================================
function DashboardPage() {
  const { currentUser } = useAuth();
  const map = {
    admin:     <AdminDashboard />,
    hr:        <HRDashboard />,
    principal: <PrincipalDashboard />,
    training:  <TrainingDashboard />,
    depthead:  <DeptHeadDashboard />,
    lecturer:  <LecturerDashboard />,
    student:   <StudentDashboard />,
  };
  return map[currentUser?.role] || null;
}

// ============================================================
// Shared routers - Một route phục vụ nhiều role
// ============================================================
function ProposalsPage() {
  const { currentUser } = useAuth();
  return currentUser?.role === 'training'
    ? <TrainingProposals />
    : <DeptHeadProposals />;
}

function MyClassesPage() {
  const { currentUser } = useAuth();
  if (currentUser?.role === 'depthead')  return <DeptHeadMyClasses />;
  if (currentUser?.role === 'lecturer')  return <LecturerMyClasses />;
  return <StudentMyClasses />;
}

// ============================================================
// AppRouter - Toàn bộ cấu hình route
// ============================================================
export default function AppRouter() {
  const { currentUser, loading } = useAuth();

  // Đang kiểm tra token (gọi /auth/me) khi vừa load trang / F5 — đợi xong mới
  // quyết định điều hướng, tránh bị đẩy về /dang-nhap dù token vẫn còn hợp lệ
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400">
        Đang tải...
      </div>
    );
  }

  return (
    <Routes>
      {/* ── Trang đăng nhập ── */}
      <Route
        path="/dang-nhap"
        element={currentUser ? <Navigate to="/" replace /> : <Login />}
      />

      {/* Redirect /login → /dang-nhap (backward compat) */}
      <Route path="/login" element={<Navigate to="/dang-nhap" replace />} />

      {/* ── Dashboard (trang chủ sau đăng nhập) ── */}
      <Route path="/" element={
        <ProtectedRoute><DashboardPage /></ProtectedRoute>
      }/>
      <Route path="/dashboard" element={<Navigate to="/" replace />}/>

      {/* ── Hồ sơ cá nhân (tất cả role) ── */}
      <Route path="/ho-so" element={
        <ProtectedRoute><Profile /></ProtectedRoute>
      }/>
      {/* Backward compat */}
      <Route path="/profile" element={<Navigate to="/ho-so" replace />}/>

      {/* ── Thông báo (tất cả role) ── */}
      <Route path="/thong-bao" element={
        <ProtectedRoute><Announcements /></ProtectedRoute>
      }/>
      {/* Backward compat */}
      <Route path="/announcements" element={<Navigate to="/thong-bao" replace />}/>

      {/* ── Lịch học (Student + Lecturer) ── */}
      <Route path="/lich-hoc" element={
        <ProtectedRoute roles={['student', 'lecturer']}>
          <Schedule />
        </ProtectedRoute>
      }/>
      <Route path="/schedule" element={<Navigate to="/lich-hoc" replace />}/>

      {/* ── Quản lý tài khoản (Admin + HR) ── */}
      <Route path="/quan-ly-tai-khoan" element={
        <ProtectedRoute roles={['admin', 'hr']}>
          <UserManagement />
        </ProtectedRoute>
      }/>
      {/* Backward compat */}
      <Route path="/users" element={<Navigate to="/quan-ly-tai-khoan" replace />}/>

      {/* ── Báo cáo (Admin) ── */}
      <Route path="/bao-cao" element={
        <ProtectedRoute roles={['admin']}>
          <ReportsPage />
        </ProtectedRoute>
      }/>
      <Route path="/reports" element={<Navigate to="/bao-cao" replace />}/>

      {/* ── Phê duyệt (Hiệu Trưởng) ── */}
      <Route path="/phe-duyet" element={
        <ProtectedRoute roles={['principal']}>
          <Approvals />
        </ProtectedRoute>
      }/>
      <Route path="/approvals" element={<Navigate to="/phe-duyet" replace />}/>

      {/* ── Môn học (Phòng ĐT) ── */}
      <Route path="/mon-hoc" element={
        <ProtectedRoute roles={['training']}>
          <SubjectManagement />
        </ProtectedRoute>
      }/>
      <Route path="/subjects" element={<Navigate to="/mon-hoc" replace />}/>

      {/* ── Lớp học (Phòng ĐT) ── */}
      <Route path="/lop-hoc" element={
        <ProtectedRoute roles={['training']}>
          <ClassManagement />
        </ProtectedRoute>
      }/>
      <Route path="/classes" element={<Navigate to="/lop-hoc" replace />}/>

      {/* ── Đề xuất (Phòng ĐT + Trưởng BM) ── */}
      <Route path="/de-xuat" element={
        <ProtectedRoute roles={['training', 'depthead']}>
          <ProposalsPage />
        </ProtectedRoute>
      }/>
      <Route path="/proposals" element={<Navigate to="/de-xuat" replace />}/>

      {/* ── Lớp của tôi (Trưởng BM + GV + SV) ── */}
      <Route path="/lop-cua-toi" element={
        <ProtectedRoute roles={['depthead', 'lecturer', 'student']}>
          <MyClassesPage />
        </ProtectedRoute>
      }/>
      <Route path="/my-classes" element={<Navigate to="/lop-cua-toi" replace />}/>

      {/* ── Phân công GV (Trưởng BM) ── */}
      <Route path="/phan-cong-giang-vien" element={
        <ProtectedRoute roles={['depthead']}>
          <LecturerAssignment />
        </ProtectedRoute>
      }/>
      <Route path="/assign-lecturer" element={<Navigate to="/phan-cong-giang-vien" replace />}/>

      {/* ── Đăng ký học phần (SV) ── */}
      <Route path="/dang-ky-hoc-phan" element={
        <ProtectedRoute roles={['student']}>
          <ClassRegistration />
        </ProtectedRoute>
      }/>
      <Route path="/register" element={<Navigate to="/dang-ky-hoc-phan" replace />}/>

      {/* ── Bảng điểm (SV) ── */}
      <Route path="/bang-diem" element={
        <ProtectedRoute roles={['student']}>
          <StudentGrades />
        </ProtectedRoute>
      }/>
      <Route path="/grades" element={<Navigate to="/bang-diem" replace />}/>

      {/* 404 - Về trang chủ */}
      <Route path="*" element={<Navigate to="/" replace />}/>
    </Routes>
  );
}
