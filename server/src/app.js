import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import systemRoutes from './routes/system.routes.js';
import academicRoutes from './routes/academic.routes.js';
import subjectsRoutes from './routes/subjects.routes.js';
import classesRoutes from './routes/classes.routes.js';
import enrollmentsRoutes from './routes/enrollments.routes.js';
import proposalsRoutes from './routes/proposals.routes.js';
import lessonsRoutes from './routes/lessons.routes.js';
import materialsRoutes from './routes/materials.routes.js';
import assignmentsRoutes from './routes/assignments.routes.js';
import examsRoutes from './routes/exams.routes.js';
import gradesRoutes from './routes/grades.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import forumRoutes from './routes/forum.routes.js';
import lecturersRoutes from './routes/lecturers.routes.js';
import financeRoutes from './routes/finance.routes.js';
import announcementsRoutes from './routes/announcements.routes.js';
import reportsRoutes from './routes/reports.routes.js';

dotenv.config();
const app = express();

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '15mb' })); // 15mb vì avatar base64 có thể lớn

// Giới hạn số request đăng nhập để chống brute-force mật khẩu (#2)
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
app.use('/api/auth/login', loginLimiter);

// Phục vụ file đã upload (học liệu, bài tập, avatar...) — KHÔNG để public danh sách thư mục
app.use('/uploads', express.static(path.resolve(process.env.UPLOAD_DIR || 'uploads')));

app.get('/api/health', (req, res) => res.json({ success: true, message: 'UniLMS API đang chạy' }));

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/system', systemRoutes);
app.use('/api/academic', academicRoutes);
app.use('/api/subjects', subjectsRoutes);
app.use('/api/classes', classesRoutes);
app.use('/api/enrollments', enrollmentsRoutes);
app.use('/api/proposals', proposalsRoutes);
app.use('/api/lessons', lessonsRoutes);
app.use('/api/materials', materialsRoutes);
app.use('/api/assignments', assignmentsRoutes);
app.use('/api/exams', examsRoutes);
app.use('/api/grades', gradesRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/forum', forumRoutes);
app.use('/api/lecturers', lecturersRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api', announcementsRoutes); // /api/announcements, /api/notifications
app.use('/api/reports', reportsRoutes);

app.use((req, res) => res.status(404).json({ success: false, message: 'Không tìm thấy đường dẫn API này' }));
app.use(errorHandler);

export default app;
