// Lớp giao tiếp với backend thật (Express + MySQL) — thay cho localStorage.
// Mọi hàm trả về Promise<JSON từ server>. Lỗi mạng/lỗi server đều được bắt
// và trả về dạng { success:false, message } để code gọi không bị crash.

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const TOKEN_KEY = 'unilms_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, { method = 'GET', body, isFormData = false, params } = {}) {
  let url = `${BASE_URL}${path}`;
  if (params) {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    if (qs) url += `?${qs}`;
  }

  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload = body;
  if (body && !isFormData) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, { method, headers, body: payload });
  } catch (err) {
    return { success: false, message: 'Không thể kết nối tới server. Kiểm tra backend (npm run dev trong thư mục server) đã chạy chưa.' };
  }

  let data;
  try {
    data = await res.json();
  } catch {
    return { success: false, message: `Server trả về dữ liệu không hợp lệ (HTTP ${res.status})` };
  }
  return data;
}

export const api = {
  get: (path, params) => request(path, { method: 'GET', params }),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  del: (path, body) => request(path, { method: 'DELETE', body }),
  upload: (path, formData, method = 'POST') => request(path, { method, body: formData, isFormData: true }),
  fileUrl: (path) => `${BASE_URL}${path}`,
};
