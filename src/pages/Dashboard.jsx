// ============================================================
// DASHBOARD PAGES - Trang chủ sau khi đăng nhập
// Mỗi role có dashboard riêng với thống kê phù hợp
// Real-time notifications hiển thị tại đây
// ============================================================

import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, BookOpen, School, ClipboardList, CheckCircle,
  XCircle, Clock, Bell, TrendingUp, Award, BarChart2,
  GraduationCap, UserCheck, AlertTriangle, Activity,
  BookMarked, FileText, Star, ChevronRight, Layers,
} from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { Avatar, RoleBadge, StatusBadge, StatCard, EmptyState, PageHeader } from '../components/ui';
import { ROLE_LABELS } from '../data/database';

// ============================================================
// RECENT ACTIVITY CARD - Hoạt động gần đây (dùng chung)
// ============================================================
function RecentActivity({ userId }) {
  const { getUserNotifications } = useData();
  const notifications = getUserNotifications(userId).slice(0, 6);

  const typeIcons = {
    enrollment: '🎓', enrollment_confirm: '✅', unenroll: '⚠️',
    approval_needed: '📋', approved: '✅', rejected: '❌',
    proposal: '📝', assignment: '📚', new_lesson: '📖',
    new_exam: '📝', exam_submitted: '📊', info: 'ℹ️',
  };
  const formatTime = (iso) => {
    const d = new Date(iso), now = new Date();
    const diff = Math.floor((now - d) / 1000);
    if (diff < 60) return 'Vừa xong';
    if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
    return d.toLocaleDateString('vi-VN');
  };

  return (
    <div className="card">
      <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
        <Activity size={18} className="text-primary-600" /> Hoạt động gần đây
      </h3>
      {notifications.length === 0 ? (
        <p className="text-slate-400 text-sm text-center py-6">Chưa có hoạt động nào</p>
      ) : (
        <div className="space-y-3">
          {notifications.map(n => (
            <div key={n.id} className={`flex gap-3 p-3 rounded-xl transition-colors ${!n.isRead ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
              <span className="text-xl flex-shrink-0">{typeIcons[n.type] || 'ℹ️'}</span>
              <div className="flex-1 min-w-0">
                <p className={`text-sm leading-snug ${!n.isRead ? 'font-medium text-slate-800' : 'text-slate-600'}`}>
                  {n.message}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">{formatTime(n.createdAt)}</p>
              </div>
              {!n.isRead && <div className="w-2 h-2 rounded-full bg-primary-500 flex-shrink-0 mt-2" />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// QUICK STATS CARD
// ============================================================
function QuickLink({ icon, label, desc, color, onClick }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600 hover:bg-blue-100',
    green: 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100',
    amber: 'bg-amber-50 text-amber-600 hover:bg-amber-100',
    red: 'bg-red-50 text-red-600 hover:bg-red-100',
    purple: 'bg-purple-50 text-purple-600 hover:bg-purple-100',
    orange: 'bg-orange-50 text-orange-600 hover:bg-orange-100',
  };
  return (
    <button onClick={onClick}
      className={`flex items-center gap-4 p-4 rounded-xl transition-all text-left w-full ${colors[color]}`}>
      <div className="flex-shrink-0">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm">{label}</p>
        <p className="text-xs opacity-70 mt-0.5">{desc}</p>
      </div>
      <ChevronRight size={16} className="flex-shrink-0 opacity-50" />
    </button>
  );
}

// ============================================================
// ADMIN DASHBOARD
// ============================================================
export function AdminDashboard() {
  const { db } = useData();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const stats = {
    totalUsers: db.users.filter(u => u.status === 'active').length,
    totalSubjects: db.subjects.filter(s => s.status === 'approved').length,
    totalClasses: db.classes.length,
    totalEnrollments: db.enrollments.filter(e => e.status === 'enrolled').length,
    pendingApprovals: db.subjects.filter(s => ['pending_training','pending_principal'].includes(s.status)).length,
    totalStudents: db.users.filter(u => u.role === 'student' && u.status === 'active').length,
  };

  // Đăng ký gần đây (real-time) - admin thấy tất cả
  const recentEnrollments = useMemo(() =>
    db.enrollments.filter(e => e.status === 'enrolled')
      .sort((a,b) => new Date(b.enrolledAt) - new Date(a.enrolledAt)).slice(0,5),
    [db.enrollments]
  );

  return (
    <div className="page-fade">
      <PageHeader
        title={`Xin chào, ${currentUser?.fullName}! 👋`}
        subtitle="Tổng quan hệ thống EduLMS"
      />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        <StatCard icon={<Users size={20}/>} label="Người dùng" value={stats.totalUsers} color="blue"/>
        <StatCard icon={<BookOpen size={20}/>} label="Môn học" value={stats.totalSubjects} color="green"/>
        <StatCard icon={<School size={20}/>} label="Lớp học" value={stats.totalClasses} color="purple"/>
        <StatCard icon={<GraduationCap size={20}/>} label="Sinh viên" value={stats.totalStudents} color="orange"/>
        <StatCard icon={<UserCheck size={20}/>} label="Đăng ký" value={stats.totalEnrollments} color="green"/>
        <StatCard icon={<Clock size={20}/>} label="Chờ duyệt" value={stats.pendingApprovals} color="yellow"/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick links */}
        <div className="lg:col-span-1 space-y-3">
          <h3 className="font-bold text-slate-700 text-sm uppercase tracking-wide">Truy cập nhanh</h3>
          <QuickLink icon={<Users size={20}/>} label="Quản lý tài khoản" desc={`${stats.totalUsers} tài khoản đang hoạt động`} color="blue" onClick={() => navigate('/quan-ly-tai-khoan')}/>
          <QuickLink icon={<BarChart2 size={20}/>} label="Báo cáo tổng quan" desc="Xem thống kê hệ thống" color="purple" onClick={() => navigate('/bao-cao')}/>
        </div>

        {/* Đăng ký gần đây (REAL-TIME) */}
        <div className="lg:col-span-2">
          <div className="card mb-4">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Bell size={18} className="text-primary-600"/>
              Đăng ký lớp gần đây
              <span className="badge badge-green text-xs">Live</span>
            </h3>
            {recentEnrollments.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-4">Chưa có đăng ký</p>
            ) : (
              <div className="space-y-2">
                {recentEnrollments.map(e => {
                  const student = db.users.find(u => u.id === e.studentId);
                  const cls = db.classes.find(c => c.id === e.classId);
                  const subject = db.subjects.find(s => s.id === cls?.subjectId);
                  return (
                    <div key={e.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                      <Avatar user={student} size="sm"/>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-800">{student?.fullName}</p>
                        <p className="text-xs text-slate-500 truncate">→ {cls?.name} • {subject?.name}</p>
                      </div>
                      <span className="text-xs text-slate-400 flex-shrink-0">
                        {new Date(e.enrolledAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <RecentActivity userId={currentUser?.id} />
        </div>
      </div>
    </div>
  );
}

// ============================================================
// HR DASHBOARD
// ============================================================
export function HRDashboard() {
  const { db } = useData();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const managed = ['training','depthead','lecturer','student'];
  const stats = {
    total: db.users.filter(u => managed.includes(u.role) && u.status === 'active').length,
    lecturers: db.users.filter(u => u.role === 'lecturer' && u.status === 'active').length,
    students: db.users.filter(u => u.role === 'student' && u.status === 'active').length,
    deptHeads: db.users.filter(u => u.role === 'depthead' && u.status === 'active').length,
  };

  // Danh sách nhân sự gần đây
  const recentUsers = db.users.filter(u => managed.includes(u.role))
    .sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0,6);

  return (
    <div className="page-fade">
      <PageHeader title={`Xin chào, ${currentUser?.fullName}! 👋`} subtitle="Quản lý nhân sự hệ thống" />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <StatCard icon={<Users size={20}/>} label="Tổng nhân sự" value={stats.total} color="blue"/>
        <StatCard icon={<UserCheck size={20}/>} label="Giảng viên" value={stats.lecturers} color="green"/>
        <StatCard icon={<GraduationCap size={20}/>} label="Sinh viên" value={stats.students} color="purple"/>
        <StatCard icon={<Layers size={20}/>} label="Trưởng BM" value={stats.deptHeads} color="orange"/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-800">Nhân sự gần đây</h3>
            <button onClick={() => navigate('/quan-ly-tai-khoan')} className="text-xs text-primary-600 hover:underline">Xem tất cả</button>
          </div>
          <div className="space-y-2">
            {recentUsers.map(u => (
              <div key={u.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50">
                <Avatar user={u} size="sm"/>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{u.fullName}</p>
                  <p className="text-xs text-slate-400">{u.department}</p>
                </div>
                <RoleBadge role={u.role}/>
              </div>
            ))}
          </div>
        </div>
        <RecentActivity userId={currentUser?.id} />
      </div>
    </div>
  );
}

// ============================================================
// PRINCIPAL DASHBOARD
// ============================================================
export function PrincipalDashboard() {
  const { db } = useData();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const pendingApprovals = db.subjects.filter(s => s.status === 'pending_principal');
  const approvedCount = db.subjects.filter(s => s.status === 'approved').length;
  const rejectedCount = db.subjects.filter(s => s.status === 'rejected').length;

  return (
    <div className="page-fade">
      <PageHeader title={`Xin chào, ${currentUser?.fullName}! 👋`} subtitle="Bảng điều khiển Hiệu Trưởng" />

      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard icon={<Clock size={20}/>} label="Chờ phê duyệt" value={pendingApprovals.length} color="yellow"
          trend="Cần xem xét" onClick={() => navigate('/phe-duyet')}/>
        <StatCard icon={<CheckCircle size={20}/>} label="Đã phê duyệt" value={approvedCount} color="green"/>
        <StatCard icon={<XCircle size={20}/>} label="Đã từ chối" value={rejectedCount} color="red"/>
      </div>

      {/* Cần phê duyệt ngay */}
      {pendingApprovals.length > 0 && (
        <div className="card mb-6 border-2 border-amber-200 bg-amber-50/50">
          <div className="flex items-center gap-3 mb-4">
            <AlertTriangle size={20} className="text-amber-600"/>
            <h3 className="font-bold text-amber-800">⏰ Cần phê duyệt ngay ({pendingApprovals.length})</h3>
            <button onClick={() => navigate('/phe-duyet')} className="ml-auto btn-warning-sm">Xem tất cả</button>
          </div>
          <div className="space-y-2">
            {pendingApprovals.slice(0,3).map(sub => (
              <div key={sub.id} className="flex items-center justify-between p-3 bg-white rounded-xl border border-amber-200">
                <div>
                  <span className="font-semibold text-slate-800">{sub.name}</span>
                  <span className="badge badge-gray ml-2 font-mono text-xs">{sub.code}</span>
                </div>
                <button onClick={() => navigate('/phe-duyet')} className="btn-primary-sm">Xem xét</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <RecentActivity userId={currentUser?.id} />
    </div>
  );
}

// ============================================================
// TRAINING DEPARTMENT DASHBOARD
// ============================================================
export function TrainingDashboard() {
  const { db } = useData();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const stats = {
    subjects: db.subjects.length,
    approved: db.subjects.filter(s => s.status === 'approved').length,
    pendingTraining: db.subjects.filter(s => s.status === 'pending_training').length,
    classes: db.classes.length,
    pendingProposals: db.proposals.filter(p => p.status === 'pending_training').length,
    openClasses: db.classes.filter(c => c.status === 'open').length,
  };

  return (
    <div className="page-fade">
      <PageHeader title={`Xin chào, ${currentUser?.fullName}! 👋`} subtitle="Phòng Đào Tạo - Quản lý chương trình học" />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        <StatCard icon={<BookOpen size={20}/>} label="Tổng môn học" value={stats.subjects} color="blue" onClick={() => navigate('/mon-hoc')}/>
        <StatCard icon={<CheckCircle size={20}/>} label="Đã duyệt" value={stats.approved} color="green"/>
        <StatCard icon={<Clock size={20}/>} label="Chờ ĐT xét" value={stats.pendingTraining} color="yellow" onClick={() => navigate('/mon-hoc')}/>
        <StatCard icon={<School size={20}/>} label="Tổng lớp học" value={stats.classes} color="purple" onClick={() => navigate('/lop-hoc')}/>
        <StatCard icon={<CheckCircle size={20}/>} label="Lớp đang mở" value={stats.openClasses} color="green"/>
        <StatCard icon={<FileText size={20}/>} label="Đề xuất chờ" value={stats.pendingProposals} color="orange" onClick={() => navigate('/de-xuat')}/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h3 className="font-bold text-slate-700 text-sm uppercase tracking-wide">Truy cập nhanh</h3>
          <QuickLink icon={<BookOpen size={20}/>} label="Quản lý Môn học" desc={`${stats.pendingTraining} môn chờ xem xét`} color="blue" onClick={() => navigate('/mon-hoc')}/>
          <QuickLink icon={<School size={20}/>} label="Quản lý Lớp học" desc={`${stats.classes} lớp đang hoạt động`} color="green" onClick={() => navigate('/lop-hoc')}/>
          <QuickLink icon={<ClipboardList size={20}/>} label="Đề xuất mở lớp" desc={`${stats.pendingProposals} đề xuất chờ xử lý`} color="orange" onClick={() => navigate('/de-xuat')}/>
        </div>
        <RecentActivity userId={currentUser?.id} />
      </div>
    </div>
  );
}

// ============================================================
// DEPARTMENT HEAD DASHBOARD
// ============================================================
export function DeptHeadDashboard() {
  const { db } = useData();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const myClasses = db.classes.filter(c => c.deptHeadId === currentUser.id);
  const myProposals = db.proposals.filter(p => p.requestedBy === currentUser.id);
  const unassigned = myClasses.filter(c => !c.lecturerId).length;
  const totalEnrolled = myClasses.reduce((acc, c) => {
    return acc + db.enrollments.filter(e => e.classId === c.id && e.status === 'enrolled').length;
  }, 0);

  // Đăng ký gần đây vào lớp mình quản lý (REAL-TIME)
  const recentEnrollments = useMemo(() => {
    const myClassIds = myClasses.map(c => c.id);
    return db.enrollments.filter(e => myClassIds.includes(e.classId) && e.status === 'enrolled')
      .sort((a,b) => new Date(b.enrolledAt) - new Date(a.enrolledAt)).slice(0,5);
  }, [db.enrollments, myClasses]);

  return (
    <div className="page-fade">
      <PageHeader title={`Xin chào, ${currentUser?.fullName}! 👋`} subtitle="Trưởng Bộ Môn - Quản lý lớp học" />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <StatCard icon={<School size={20}/>} label="Lớp quản lý" value={myClasses.length} color="blue" onClick={() => navigate('/lop-cua-toi')}/>
        <StatCard icon={<Users size={20}/>} label="SV đã đăng ký" value={totalEnrolled} color="green"/>
        <StatCard icon={<AlertTriangle size={20}/>} label="Chưa có GV" value={unassigned} color="red" onClick={() => navigate('/phan-cong-giang-vien')}/>
        <StatCard icon={<FileText size={20}/>} label="Đề xuất đã gửi" value={myProposals.length} color="purple" onClick={() => navigate('/de-xuat')}/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* SV đăng ký gần đây - REAL-TIME */}
        <div className="lg:col-span-2 card">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Bell size={18} className="text-green-600"/>
            Sinh viên đăng ký gần đây
            <span className="badge badge-green text-xs">Live</span>
          </h3>
          {recentEnrollments.length === 0 ? (
            <EmptyState icon="👥" title="Chưa có sinh viên đăng ký" description="Sinh viên đăng ký sẽ hiển thị tại đây ngay lập tức" />
          ) : (
            <div className="space-y-2">
              {recentEnrollments.map(e => {
                const student = db.users.find(u => u.id === e.studentId);
                const cls = db.classes.find(c => c.id === e.classId);
                const subject = db.subjects.find(s => s.id === cls?.subjectId);
                return (
                  <div key={e.id} className="flex items-center gap-3 p-3 bg-green-50 rounded-xl border border-green-200">
                    <Avatar user={student} size="sm"/>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800">{student?.fullName}</p>
                      <p className="text-xs text-slate-500 truncate">{cls?.name} • {subject?.name}</p>
                    </div>
                    <span className="text-xs text-slate-400">{new Date(e.enrolledAt).toLocaleTimeString('vi-VN')}</span>
                    <span className="badge badge-green flex-shrink-0">+1</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-bold text-slate-700 text-sm uppercase tracking-wide">Truy cập nhanh</h3>
            <QuickLink icon={<FileText size={20}/>} label="Gửi đề xuất" desc="Đề xuất mở lớp / môn mới" color="blue" onClick={() => navigate('/de-xuat')}/>
            <QuickLink icon={<UserCheck size={20}/>} label="Phân công GV" desc={`${unassigned} lớp chờ phân công`} color={unassigned > 0 ? 'red' : 'green'} onClick={() => navigate('/phan-cong-giang-vien')}/>
          </div>
          <RecentActivity userId={currentUser?.id} />
        </div>
      </div>
    </div>
  );
}

// ============================================================
// LECTURER DASHBOARD
// ============================================================
export function LecturerDashboard() {
  const { db } = useData();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const myClasses = db.classes.filter(c => c.lecturerId === currentUser.id);
  const myClassIds = myClasses.map(c => c.id);
  const totalStudents = db.enrollments.filter(e => myClassIds.includes(e.classId) && e.status === 'enrolled').length;
  const totalLessons = db.lessons.filter(l => myClassIds.includes(l.classId)).length;
  const totalExams = db.exams.filter(e => myClassIds.includes(e.classId)).length;
  const totalSubmissions = db.grades.filter(g => myClassIds.includes(g.classId)).length;

  // Đăng ký gần đây vào lớp mình dạy (REAL-TIME)
  const recentEnrollments = useMemo(() =>
    db.enrollments.filter(e => myClassIds.includes(e.classId) && e.status === 'enrolled')
      .sort((a,b) => new Date(b.enrolledAt) - new Date(a.enrolledAt)).slice(0,4),
    [db.enrollments, myClassIds]
  );

  // Bài nộp gần đây
  const recentSubmissions = db.grades.filter(g => myClassIds.includes(g.classId))
    .sort((a,b) => new Date(b.submittedAt) - new Date(a.submittedAt)).slice(0,4);

  return (
    <div className="page-fade">
      <PageHeader title={`Xin chào, ${currentUser?.fullName}! 👋`} subtitle="Giảng Viên - Quản lý giảng dạy" />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <StatCard icon={<School size={20}/>} label="Lớp giảng dạy" value={myClasses.length} color="blue" onClick={() => navigate('/lop-cua-toi')}/>
        <StatCard icon={<Users size={20}/>} label="Tổng sinh viên" value={totalStudents} color="green"/>
        <StatCard icon={<BookOpen size={20}/>} label="Bài giảng" value={totalLessons} color="purple"/>
        <StatCard icon={<FileText size={20}/>} label="Bài nộp" value={totalSubmissions} color="orange"/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {/* SV mới đăng ký - REAL-TIME */}
          <div className="card">
            <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
              <Bell size={16} className="text-green-500"/>
              Sinh viên đăng ký mới
              <span className="badge badge-green text-xs">Live</span>
            </h3>
            {recentEnrollments.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-4">Chưa có sinh viên nào đăng ký</p>
            ) : (
              <div className="space-y-2">
                {recentEnrollments.map(e => {
                  const student = db.users.find(u => u.id === e.studentId);
                  const cls = db.classes.find(c => c.id === e.classId);
                  return (
                    <div key={e.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                      <Avatar user={student} size="sm"/>
                      <div className="flex-1">
                        <p className="text-sm font-medium">{student?.fullName}</p>
                        <p className="text-xs text-slate-400">{cls?.name}</p>
                      </div>
                      <span className="text-xs text-slate-400">{new Date(e.enrolledAt).toLocaleDateString('vi-VN')}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bài nộp gần đây */}
          {recentSubmissions.length > 0 && (
            <div className="card">
              <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
                <FileText size={16} className="text-primary-600"/> Bài nộp gần đây
              </h3>
              <div className="space-y-2">
                {recentSubmissions.map(g => {
                  const student = db.users.find(u => u.id === g.studentId);
                  const exam = db.exams.find(e => e.id === g.examId);
                  return (
                    <div key={g.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                      <Avatar user={student} size="sm"/>
                      <div className="flex-1">
                        <p className="text-sm font-medium">{student?.fullName}</p>
                        <p className="text-xs text-slate-400">{exam?.title}</p>
                      </div>
                      <span className={`text-lg font-bold ${g.status==='pass'?'text-green-600':'text-red-600'}`}>{g.score}</span>
                      <span className={`badge ${g.status==='pass'?'badge-green':'badge-red'}`}>{g.status==='pass'?'Đạt':'Không đạt'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-bold text-slate-700 text-sm uppercase tracking-wide">Truy cập nhanh</h3>
            <QuickLink icon={<BookMarked size={20}/>} label="Lớp giảng dạy" desc="Quản lý bài giảng & đề thi" color="blue" onClick={() => navigate('/lop-cua-toi')}/>
          </div>
          <RecentActivity userId={currentUser?.id} />
        </div>
      </div>
    </div>
  );
}

// ============================================================
// STUDENT DASHBOARD
// ============================================================
export function StudentDashboard() {
  const { db } = useData();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const myEnrollments = db.enrollments.filter(e => e.studentId === currentUser.id && e.status === 'enrolled');
  const myClassIds = myEnrollments.map(e => e.classId);
  const myGrades = db.grades.filter(g => g.studentId === currentUser.id);
  const myClasses = db.classes.filter(c => myClassIds.includes(c.id));

  // Bài thi đang mở
  const activeExams = useMemo(() => {
    const now = new Date();
    return db.exams.filter(e => {
      if (!myClassIds.includes(e.classId)) return false;
      const start = new Date(e.startTime), end = new Date(e.endTime);
      const attempted = db.examAttempts.some(a => a.examId === e.id && a.studentId === currentUser.id);
      return now >= start && now <= end && !attempted;
    });
  }, [db.exams, db.examAttempts, myClassIds, currentUser.id]);

  // Bài thi sắp diễn ra
  const upcomingExams = useMemo(() => {
    const now = new Date();
    return db.exams.filter(e => {
      if (!myClassIds.includes(e.classId)) return false;
      return new Date(e.startTime) > now;
    }).slice(0, 3);
  }, [db.exams, myClassIds]);

  const avgScore = myGrades.length > 0
    ? (myGrades.reduce((a, g) => a + g.score, 0) / myGrades.length).toFixed(1) : null;
  const passCount = myGrades.filter(g => g.status === 'pass').length;

  return (
    <div className="page-fade">
      <PageHeader
        title={`Xin chào, ${currentUser?.fullName}! 🎓`}
        subtitle={`MSSV: ${currentUser?.studentId || '—'} • ${currentUser?.course || ''}`}
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <StatCard icon={<BookOpen size={20}/>} label="Lớp đã đăng ký" value={myEnrollments.length} color="blue" onClick={() => navigate('/lop-cua-toi')}/>
        <StatCard icon={<FileText size={20}/>} label="Đã làm bài" value={myGrades.length} color="purple"/>
        <StatCard icon={<CheckCircle size={20}/>} label="Bài đạt" value={passCount} color="green"/>
        <StatCard icon={<Award size={20}/>} label="Điểm TB" value={avgScore || '—'} color="orange" onClick={() => navigate('/bang-diem')}/>
      </div>

      {/* Cảnh báo bài thi đang mở */}
      {activeExams.length > 0 && (
        <div className="card mb-6 border-2 border-green-300 bg-green-50">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center animate-pulse">
              <FileText size={16} className="text-white"/>
            </div>
            <h3 className="font-bold text-green-800">🎯 Bài kiểm tra đang mở ({activeExams.length})</h3>
          </div>
          <div className="space-y-2">
            {activeExams.map(exam => {
              const cls = db.classes.find(c => c.id === exam.classId);
              const subject = db.subjects.find(s => s.id === cls?.subjectId);
              const timeLeft = Math.max(0, new Date(exam.endTime) - new Date());
              const minutesLeft = Math.floor(timeLeft / 60000);
              return (
                <div key={exam.id} className="flex items-center justify-between bg-white p-3 rounded-xl border border-green-200">
                  <div>
                    <p className="font-semibold text-slate-800">{exam.title}</p>
                    <p className="text-sm text-slate-500">{subject?.name} • {exam.duration} phút</p>
                    <p className="text-xs text-red-500 font-medium">⏰ Còn {minutesLeft} phút</p>
                  </div>
                  <button onClick={() => navigate('/lop-cua-toi')} className="btn-success">
                    Vào thi ngay →
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lớp đang học */}
        <div className="lg:col-span-2">
          <div className="card mb-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-800">📚 Lớp đang học</h3>
              <button onClick={() => navigate('/lop-cua-toi')} className="text-xs text-primary-600 hover:underline">Xem tất cả</button>
            </div>
            {myClasses.length === 0 ? (
              <EmptyState icon="📖" title="Chưa đăng ký lớp nào"
                description="Vào đăng ký học phần để chọn lớp học"
                action={<button onClick={() => navigate('/dang-ky-hoc-phan')} className="btn-primary mt-2">Đăng ký ngay</button>}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {myClasses.slice(0,4).map(cls => {
                  const subject = db.subjects.find(s => s.id === cls.subjectId);
                  const lecturer = db.users.find(u => u.id === cls.lecturerId);
                  const lessons = db.lessons.filter(l => l.classId === cls.id).length;
                  return (
                    <div key={cls.id} onClick={() => navigate('/lop-cua-toi')}
                      className="p-3 bg-slate-50 rounded-xl hover:bg-primary-50 cursor-pointer transition-colors border border-transparent hover:border-primary-200">
                      <p className="font-semibold text-slate-800 text-sm">{cls.name}</p>
                      <p className="text-xs text-primary-600">{subject?.name}</p>
                      <p className="text-xs text-slate-400 mt-1">{lecturer?.fullName || 'Chưa có GV'}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="badge badge-gray text-xs">{lessons} bài giảng</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bài thi sắp tới */}
          {upcomingExams.length > 0 && (
            <div className="card">
              <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
                <Calendar size={16} className="text-amber-600"/> Bài kiểm tra sắp tới
              </h3>
              <div className="space-y-2">
                {upcomingExams.map(exam => {
                  const cls = db.classes.find(c => c.id === exam.classId);
                  return (
                    <div key={exam.id} className="flex items-center justify-between p-3 bg-amber-50 rounded-xl border border-amber-200">
                      <div>
                        <p className="text-sm font-medium text-slate-800">{exam.title}</p>
                        <p className="text-xs text-slate-500">{cls?.name} • {exam.duration} phút</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-amber-700 font-medium">{new Date(exam.startTime).toLocaleDateString('vi-VN')}</p>
                        <p className="text-xs text-slate-400">{new Date(exam.startTime).toLocaleTimeString('vi-VN', {hour:'2-digit',minute:'2-digit'})}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-bold text-slate-700 text-sm uppercase tracking-wide">Truy cập nhanh</h3>
            <QuickLink icon={<ClipboardList size={20}/>} label="Đăng ký học phần" desc="Tìm và đăng ký lớp mới" color="blue" onClick={() => navigate('/dang-ky-hoc-phan')}/>
            <QuickLink icon={<Award size={20}/>} label="Xem bảng điểm" desc={avgScore ? `Điểm TB: ${avgScore}` : 'Chưa có điểm'} color="purple" onClick={() => navigate('/bang-diem')}/>
          </div>
          <RecentActivity userId={currentUser?.id} />
        </div>
      </div>
    </div>
  );
}

// ============================================================
// REPORTS PAGE - Dành cho Admin
// ============================================================
export function ReportsPage() {
  const { db } = useData();

  const stats = {
    users: db.users.filter(u => u.status === 'active').length,
    subjects: db.subjects.filter(s => s.status === 'approved').length,
    classes: db.classes.length,
    enrollments: db.enrollments.filter(e => e.status === 'enrolled').length,
    grades: db.grades.length,
    passRate: db.grades.length > 0 ? ((db.grades.filter(g => g.status==='pass').length / db.grades.length) * 100).toFixed(0) : 0,
  };

  const roleStats = ['admin','hr','principal','training','depthead','lecturer','student'].map(role => ({
    role,
    count: db.users.filter(u => u.role === role && u.status === 'active').length,
  }));

  return (
    <div className="page-fade">
      <PageHeader title="Báo Cáo Tổng Quan" subtitle="Thống kê toàn hệ thống" />

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
        <StatCard icon={<Users size={20}/>} label="Người dùng" value={stats.users} color="blue"/>
        <StatCard icon={<BookOpen size={20}/>} label="Môn học" value={stats.subjects} color="green"/>
        <StatCard icon={<School size={20}/>} label="Lớp học" value={stats.classes} color="purple"/>
        <StatCard icon={<GraduationCap size={20}/>} label="Tổng đăng ký" value={stats.enrollments} color="orange"/>
        <StatCard icon={<FileText size={20}/>} label="Bài đã nộp" value={stats.grades} color="blue"/>
        <StatCard icon={<TrendingUp size={20}/>} label="Tỉ lệ đạt" value={`${stats.passRate}%`} color="green"/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Phân bổ người dùng */}
        <div className="card">
          <h3 className="font-bold text-slate-800 mb-4">Phân bổ người dùng theo vai trò</h3>
          <div className="space-y-3">
            {roleStats.map(({ role, count }) => (
              <div key={role}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-600">{ROLE_LABELS[role]}</span>
                  <span className="font-semibold">{count}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full">
                  <div className="h-2 bg-primary-500 rounded-full transition-all" style={{width: stats.users > 0 ? `${(count/stats.users)*100}%` : '0%'}}/>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Trạng thái lớp học */}
        <div className="card">
          <h3 className="font-bold text-slate-800 mb-4">Trạng thái lớp học</h3>
          {db.classes.map(cls => {
            const enrolled = db.enrollments.filter(e => e.classId === cls.id && e.status === 'enrolled').length;
            const subject = db.subjects.find(s => s.id === cls.subjectId);
            return (
              <div key={cls.id} className="flex items-center gap-3 mb-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700 truncate">{cls.name}</p>
                  <p className="text-xs text-slate-400 truncate">{subject?.name}</p>
                </div>
                <div className="text-right flex-shrink-0 w-20">
                  <div className="h-1.5 bg-slate-200 rounded-full mb-1">
                    <div className={`h-1.5 rounded-full ${enrolled/cls.capacity >= 1 ? 'bg-red-500' : enrolled/cls.capacity >= 0.7 ? 'bg-amber-500' : 'bg-green-500'}`}
                      style={{width: `${Math.min(100,(enrolled/cls.capacity)*100)}%`}}/>
                  </div>
                  <p className="text-xs text-slate-500">{enrolled}/{cls.capacity}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
