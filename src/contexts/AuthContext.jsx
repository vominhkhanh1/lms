// ============================================================
// AuthContext.jsx - Quản lý đăng nhập/đăng xuất qua API thật (JWT)
// ============================================================
// KHÁC BẢN CŨ: không còn đọc/ghi trực tiếp vào db.users (localStorage).
// Toàn bộ xác thực (mật khẩu, token) do server xử lý — mật khẩu được hash
// bằng bcrypt phía server, không bao giờ lưu plaintext hay đi qua client.
// ============================================================
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getToken, setToken } from '../services/api';

const AuthContext = createContext(null);

// Map field snake_case (API) → camelCase, GIỐNG HỆT mapUser() trong
// DataContext.jsx — currentUser phải có cùng "hình dạng" với db.users để
// các trang (Profile, Dashboard...) đọc currentUser.fullName/.avatar/...
// không bị vỡ.
function mapCurrentUser(u) {
  if (!u) return null;
  return {
    id: u.id, username: u.username, fullName: u.full_name, role: u.role,
    email: u.email, phone: u.phone, avatar: u.avatar_base64, department: u.department_label,
    status: u.status, studentId: u.student_code || undefined, course: u.cohort_name || undefined,
  };
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true); // đang kiểm tra token lúc load trang

  useEffect(() => {
    (async () => {
      const token = getToken();
      if (!token) {
        setLoading(false);
        return;
      }
      const result = await api.get('/auth/me');
      if (result.success) {
        setCurrentUser(mapCurrentUser(result.user));
      } else {
        setToken(null); // token hỏng/hết hạn → xoá, coi như chưa đăng nhập
      }
      setLoading(false);
    })();
  }, []);

  const login = useCallback(async (username, password) => {
    const result = await api.post('/auth/login', { username, password });
    if (result.success) {
      setToken(result.token);
      const mapped = mapCurrentUser(result.user);
      setCurrentUser(mapped);
      return { ...result, user: mapped };
    }
    return result; // { success, message, user? }
  }, []);

  const logout = useCallback(async () => {
    setToken(null);
    setCurrentUser(null);
    api.post('/auth/logout').catch(() => {}); // chạy ngầm, không cần đợi
  }, []);

  // Giữ chữ ký cũ (userId, oldPass, newPass) để KHÔNG phải sửa Profile.jsx —
  // userId không còn cần thiết vì server tự biết "đổi mật khẩu cho ai" qua token
  const changePassword = useCallback(async (_userId, oldPass, newPass) => {
    return api.post('/auth/change-password', { oldPassword: oldPass, newPassword: newPass });
  }, []);

  const updateProfile = useCallback(async (userId, updates) => {
    const result = await api.put(`/users/${userId}`, updates);
    if (result.success && result.user) {
      const mapped = mapCurrentUser(result.user);
      setCurrentUser((prev) => (prev ? { ...prev, ...mapped } : mapped));
    }
    return result;
  }, []);

  const updateAvatar = useCallback(async (userId, base64) => {
    const result = await api.put(`/users/${userId}/avatar`, { avatar: base64 });
    if (result.success) {
      setCurrentUser((prev) => (prev ? { ...prev, avatar: base64 } : prev));
    }
    return result;
  }, []);

  const value = { currentUser, loading, login, logout, changePassword, updateProfile, updateAvatar };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải dùng trong AuthProvider');
  return ctx;
}
