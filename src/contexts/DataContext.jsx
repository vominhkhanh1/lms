// ============================================================
// DataContext.jsx - Lớp đồng bộ dữ liệu với MySQL qua REST API
// ============================================================
// KHÁC BẢN CŨ: "db" không còn là localStorage — đây là BỘ NHỚ ĐỆM (cache)
// được tải từ server khi đăng nhập, và làm mới lại sau mỗi hành động thay
// đổi dữ liệu. Toàn bộ logic nghiệp vụ thật (kiểm tra sĩ số, tính điểm,
// quyền hạn...) đã chuyển sang server (server/src/routes/*.js) — nơi có
// transaction + row lock thật, an toàn với nhiều người dùng đồng thời.
//
// Để các trang (Dashboard, UserManagement, student/index...) KHÔNG phải
// sửa lại cách đọc dữ liệu (db.users, db.classes, db.enrollments...), cache
// này được map về ĐÚNG tên field camelCase như bản cũ.
// ============================================================
import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

const DataContext = createContext(null);

const EMPTY_DB = {
  users: [], subjects: [], classes: [], proposals: [], enrollments: [],
  lessons: [], exams: [], questions: [], grades: [], examAttempts: [],
  notifications: [], announcements: [],
};

// ── Mappers: snake_case (API) → camelCase (giống initialData bản cũ) ──────
const mapUser = (u) => ({
  id: u.id, username: u.username, fullName: u.full_name, role: u.role,
  email: u.email, phone: u.phone, avatar: u.avatar_base64, department: u.department_label,
  status: u.status, studentId: u.student_code || undefined, course: u.cohort_name || undefined,
});
const mapSubject = (s) => ({
  id: s.id, code: s.code, name: s.name, credits: s.credits, description: s.description,
  status: s.status, createdBy: s.created_by, proposedBy: s.proposed_by, rejectReason: s.reject_reason,
  createdAt: s.created_at,
});
const mapClass = (c) => ({
  id: c.id, subjectId: c.subject_id, name: c.name, capacity: c.capacity,
  schedule: c.schedule_text, room: c.room, semester: c.semester,
  startDate: c.start_date, endDate: c.end_date, deptHeadId: c.dept_head_id,
  lecturerId: c.lecturer_id, status: c.status, enrolled: c.enrolled ?? 0,
  meetingLink: c.meeting_link,
});
const mapProposal = (p) => ({
  id: p.id, type: p.type, subjectId: p.subject_id, requestedClasses: p.requested_classes,
  requestedBy: p.requested_by, status: p.status, note: p.note,
  resolvedBy: p.resolved_by, resolvedAt: p.resolved_at, rejectReason: p.reject_reason,
  createdAt: p.created_at,
});
const mapEnrollment = (e) => ({
  id: e.id, studentId: e.student_id, classId: e.class_section_id, status: e.status, enrolledAt: e.enrolled_at,
});
const mapLesson = (l) => ({
  id: l.id, classId: l.class_section_id, title: l.title, content: l.content, fileUrl: l.file_url,
  order: l.sort_order, createdAt: l.created_at,
});
const mapExam = (e) => ({
  id: e.id, classId: e.class_section_id, title: e.title, duration: e.duration,
  startTime: e.start_time, endTime: e.end_time, status: e.status,
  shuffleQuestions: !!e.shuffle_questions, passingScore: Number(e.passing_score),
  maxAttempts: e.max_attempts, isPublishedResult: !!e.is_published_result,
});
const mapGrade = (g) => ({
  id: g.id, studentId: g.student_id, examId: g.exam_id, classId: g.class_section_id,
  answers: typeof g.answers_json === 'string' ? JSON.parse(g.answers_json) : g.answers_json,
  score: g.score == null ? null : Number(g.score), maxScore: Number(g.max_score),
  correctCount: g.correct_count, totalQuestions: g.total_questions,
  status: g.status, timeSpent: g.time_spent, submittedAt: g.submitted_at,
});
const mapNotification = (n) => ({
  id: n.id, userId: n.user_id, message: n.message, type: n.type, isRead: !!n.is_read, createdAt: n.created_at,
});
const mapAnnouncement = (a) => ({
  id: a.id, title: a.title, content: a.content, type: a.type,
  targetRoles: a.targetRoles ?? null, isPinned: !!a.is_pinned, createdBy: a.created_by, createdAt: a.created_at,
});

export function DataProvider({ children }) {
  const { currentUser } = useAuth();
  const [db, setDb] = useState(EMPTY_DB);
  const [dataLoading, setDataLoading] = useState(false);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  // ── Các hàm refetch riêng từng bảng (gọi lại sau khi mutate) ────────────
  const refetchUsers = useCallback(async () => {
    const r = await api.get('/users');
    if (r.success) setDb((p) => ({ ...p, users: r.users.map(mapUser) }));
  }, []);
  const refetchSubjects = useCallback(async () => {
    const r = await api.get('/subjects');
    if (r.success) setDb((p) => ({ ...p, subjects: r.subjects.map(mapSubject) }));
  }, []);
  const refetchClasses = useCallback(async () => {
    const r = await api.get('/classes');
    if (r.success) setDb((p) => ({ ...p, classes: r.classSections.map(mapClass) }));
  }, []);
  const refetchProposals = useCallback(async () => {
    const r = await api.get('/proposals');
    if (r.success) setDb((p) => ({ ...p, proposals: r.proposals.map(mapProposal) }));
  }, []);
  const refetchEnrollments = useCallback(async () => {
    const r = await api.get('/enrollments');
    if (r.success) setDb((p) => ({ ...p, enrollments: r.enrollments.map(mapEnrollment) }));
  }, []);
  const refetchLessons = useCallback(async () => {
    const r = await api.get('/lessons');
    if (r.success) setDb((p) => ({ ...p, lessons: r.lessons.map(mapLesson) }));
  }, []);
  const refetchExams = useCallback(async () => {
    const r = await api.get('/exams');
    if (r.success) setDb((p) => ({ ...p, exams: r.exams.map(mapExam) }));
  }, []);
  const refetchQuestions = useCallback(async () => {
    const r = await api.get('/exams/questions/all');
    if (r.success) setDb((p) => ({ ...p, questions: r.questions }));
  }, []);
  const refetchGrades = useCallback(async () => {
    const user = currentUserRef.current;
    if (!user) return;
    const r = user.role === 'student'
      ? await api.get(`/exams/results/mine/${user.id}`)
      : await api.get('/exams/results/all');
    if (r.success) {
      const grades = (r.results || []).map(mapGrade);
      setDb((p) => ({ ...p, grades, examAttempts: grades.map((g) => ({ studentId: g.studentId, examId: g.examId })) }));
    }
  }, []);
  const refetchNotifications = useCallback(async () => {
    const r = await api.get('/notifications');
    if (r.success) setDb((p) => ({ ...p, notifications: r.notifications.map(mapNotification) }));
  }, []);
  const refetchAnnouncements = useCallback(async () => {
    const r = await api.get('/announcements');
    if (r.success) setDb((p) => ({ ...p, announcements: r.announcements.map(mapAnnouncement) }));
  }, []);

  const refetchAll = useCallback(async () => {
    setDataLoading(true);
    await Promise.all([
      refetchUsers(), refetchSubjects(), refetchClasses(), refetchProposals(),
      refetchEnrollments(), refetchLessons(), refetchExams(), refetchQuestions(),
      refetchGrades(), refetchNotifications(), refetchAnnouncements(),
    ]);
    setDataLoading(false);
  }, [refetchUsers, refetchSubjects, refetchClasses, refetchProposals, refetchEnrollments,
      refetchLessons, refetchExams, refetchQuestions, refetchGrades, refetchNotifications, refetchAnnouncements]);

  useEffect(() => {
    if (currentUser) refetchAll();
    else setDb(EMPTY_DB);
  }, [currentUser, refetchAll]);

  // ================================================================
  // NOTIFICATIONS — server tự tạo notification khi có hành động liên quan
  // (enroll, duyệt, từ chối...). Frontend chỉ cần đọc + đánh dấu đã đọc.
  // ================================================================
  const addNotification = useCallback(() => {
    // Không cần nữa: server tự tạo thông báo kèm theo mỗi hành động.
    // Giữ hàm rỗng này để KHÔNG phải sửa nơi nào còn lỡ gọi tới.
  }, []);

  const markRead = useCallback(async (notifId) => {
    setDb((p) => ({ ...p, notifications: p.notifications.map((n) => (n.id === notifId ? { ...n, isRead: true } : n)) }));
    await api.put(`/notifications/${notifId}/read`);
  }, []);

  const markAllRead = useCallback(async () => {
    setDb((p) => ({ ...p, notifications: p.notifications.map((n) => ({ ...n, isRead: true })) }));
    await api.put('/notifications/read-all');
  }, []);

  const getUserNotifications = useCallback(
    (userId) => db.notifications.filter((n) => n.userId === userId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [db.notifications]
  );

  // ================================================================
  // USERS
  // ================================================================
  const createUser = useCallback(async (userData) => {
    const result = await api.post('/users', userData);
    if (result.success) await refetchUsers();
    return result;
  }, [refetchUsers]);

  const updateUser = useCallback(async (id, updates) => {
    const result = await api.put(`/users/${id}`, updates);
    if (result.success) await refetchUsers();
    return result;
  }, [refetchUsers]);

  const deleteUser = useCallback(async (id) => {
    const result = await api.del(`/users/${id}`);
    if (result.success) await refetchUsers();
    return result;
  }, [refetchUsers]);

  const updateAvatar = useCallback(async (userId, base64) => {
    const result = await api.put(`/users/${userId}/avatar`, { avatar: base64 });
    if (result.success) await refetchUsers();
    return result;
  }, [refetchUsers]);

  // ================================================================
  // SUBJECTS (đề xuất môn học + luồng duyệt)
  // ================================================================
  const proposeSubject = useCallback(async (data) => {
    const result = await api.post('/subjects', data);
    if (result.success) await refetchSubjects();
    return result;
  }, [refetchSubjects]);

  const submitSubjectToPrincipal = useCallback(async (id) => {
    const result = await api.post(`/subjects/${id}/submit-to-principal`);
    if (result.success) await refetchSubjects();
    return result;
  }, [refetchSubjects]);

  const approveSubject = useCallback(async (id) => {
    const result = await api.post(`/subjects/${id}/approve`);
    if (result.success) await refetchSubjects();
    return result;
  }, [refetchSubjects]);

  const rejectSubject = useCallback(async (id, reason) => {
    const result = await api.post(`/subjects/${id}/reject`, { reason });
    if (result.success) await refetchSubjects();
    return result;
  }, [refetchSubjects]);

  // ================================================================
  // PROPOSALS (Trưởng BM đề xuất mở lớp)
  // ================================================================
  const submitProposal = useCallback(async (data) => {
    const result = await api.post('/proposals', data);
    if (result.success) await refetchProposals();
    return result;
  }, [refetchProposals]);

  const approveProposal = useCallback(async (id) => {
    const result = await api.post(`/proposals/${id}/approve`);
    if (result.success) await refetchProposals();
    return result;
  }, [refetchProposals]);

  const rejectProposal = useCallback(async (id, _approverId, reason) => {
    const result = await api.post(`/proposals/${id}/reject`, { reason });
    if (result.success) await refetchProposals();
    return result;
  }, [refetchProposals]);

  // ================================================================
  // CLASSES (lớp học phần)
  // ================================================================
  const createClass = useCallback(async (classData) => {
    const result = await api.post('/classes', {
      subjectId: classData.subjectId, name: classData.name, capacity: classData.capacity,
      scheduleText: classData.schedule, room: classData.room, semester: classData.semester,
      startDate: classData.startDate || null, endDate: classData.endDate || null,
      deptHeadId: classData.deptHeadId,
    });
    if (result.success) await refetchClasses();
    return result;
  }, [refetchClasses]);

  const assignLecturer = useCallback(async (classId, lecturerId) => {
    const result = await api.post(`/classes/${classId}/assign-lecturer`, { lecturerId });
    if (result.success) await refetchClasses();
    return result;
  }, [refetchClasses]);

  // ================================================================
  // ENROLLMENTS — server xử lý transaction + row lock chống vượt sĩ số
  // ================================================================
  const enrollClass = useCallback(async (classId, _studentId) => {
    const result = await api.post('/enrollments', { classSectionId: classId });
    if (result.success) await Promise.all([refetchEnrollments(), refetchClasses()]);
    return result;
  }, [refetchEnrollments, refetchClasses]);

  const unenrollClass = useCallback(async (classId, _studentId) => {
    const result = await api.post(`/enrollments/${classId}/cancel`);
    if (result.success) await Promise.all([refetchEnrollments(), refetchClasses()]);
    return result;
  }, [refetchEnrollments, refetchClasses]);

  // ================================================================
  // LESSONS (bài giảng)
  // ================================================================
  const createLesson = useCallback(async (lessonData) => {
    const result = await api.post('/lessons', {
      classSectionId: lessonData.classId, title: lessonData.title,
      content: lessonData.content, fileUrl: lessonData.fileUrl, sortOrder: lessonData.order,
    });
    if (result.success) await refetchLessons();
    return result;
  }, [refetchLessons]);

  const updateLesson = useCallback(async (id, updates) => {
    const result = await api.put(`/lessons/${id}`, {
      title: updates.title, content: updates.content, fileUrl: updates.fileUrl, sortOrder: updates.order,
    });
    if (result.success) await refetchLessons();
    return result;
  }, [refetchLessons]);

  const deleteLesson = useCallback(async (id) => {
    const result = await api.del(`/lessons/${id}`);
    if (result.success) await refetchLessons();
    return result;
  }, [refetchLessons]);

  // ================================================================
  // EXAMS / QUESTIONS
  // ================================================================
  const createExam = useCallback(async (examData) => {
    const result = await api.post('/exams', {
      classSectionId: examData.classId, title: examData.title, examType: 'quiz',
      duration: examData.duration, startTime: examData.startTime, endTime: examData.endTime,
      shuffleQuestions: examData.shuffleQuestions, passingScore: examData.passingScore,
      maxAttempts: examData.maxAttempts,
    });
    if (result.success) await refetchExams();
    return result;
  }, [refetchExams]);

  const addQuestion = useCallback(async (examId, questionData) => {
    const result = await api.post(`/exams/${examId}/add-question`, questionData);
    if (result.success) await refetchQuestions();
    return result;
  }, [refetchQuestions]);

  const updateQuestion = useCallback(async (id, updates) => {
    const result = await api.put(`/exams/question-bank/${id}`, {
      content: updates.content, options: updates.options, correctIndex: updates.correct,
    });
    if (result.success) await refetchQuestions();
    return result;
  }, [refetchQuestions]);

  const deleteQuestion = useCallback(async (id) => {
    const result = await api.del(`/exams/question-bank/${id}`);
    if (result.success) await refetchQuestions();
    return result;
  }, [refetchQuestions]);

  const submitExam = useCallback(async (examId, _studentId, answers, timeSpent) => {
    const result = await api.post(`/exams/${examId}/submit`, { answers, timeSpent });
    if (result.success) await refetchGrades();
    return result;
  }, [refetchGrades]);

  /** hasAttempted - tra cứu THUẦN TRONG BỘ NHỚ (không gọi API), giữ đồng bộ
   * như bản cũ vì được gọi trực tiếp trong lúc render danh sách đề thi */
  const hasAttempted = useCallback(
    (examId, studentId) => db.examAttempts.some((a) => a.examId === examId && a.studentId === studentId),
    [db.examAttempts]
  );

  // ================================================================
  // ANNOUNCEMENTS
  // ================================================================
  const createAnnouncement = useCallback(async (data) => {
    const result = await api.post('/announcements', data);
    if (result.success) await refetchAnnouncements();
    return result;
  }, [refetchAnnouncements]);

  const deleteAnnouncement = useCallback(async (id) => {
    const result = await api.del(`/announcements/${id}`);
    if (result.success) await refetchAnnouncements();
    return result;
  }, [refetchAnnouncements]);

  const togglePinAnnouncement = useCallback(async (id) => {
    const result = await api.put(`/announcements/${id}/toggle-pin`);
    if (result.success) await refetchAnnouncements();
    return result;
  }, [refetchAnnouncements]);

  // ================================================================
  // UTIL — không còn ý nghĩa khi dùng MySQL thật, xem Login.jsx
  // ================================================================
  const resetAllData = useCallback(() => {}, []);

  const value = {
    db,
    dataLoading,
    refetchAll,
    // Notifications
    addNotification, markRead, markAllRead, getUserNotifications,
    // Users
    createUser, updateUser, deleteUser, updateAvatar,
    // Subjects
    proposeSubject, submitSubjectToPrincipal, approveSubject, rejectSubject,
    // Proposals
    submitProposal, approveProposal, rejectProposal,
    // Classes
    createClass, assignLecturer,
    // Enrollments
    enrollClass, unenrollClass,
    // Lessons
    createLesson, updateLesson, deleteLesson,
    // Exams
    createExam, addQuestion, updateQuestion, deleteQuestion,
    submitExam, hasAttempted,
    // Announcements
    createAnnouncement, deleteAnnouncement, togglePinAnnouncement,
    // Utils
    resetAllData,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('❌ useData() phải được dùng bên trong <DataProvider>');
  }
  return ctx;
}
