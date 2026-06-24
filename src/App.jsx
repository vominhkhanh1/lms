// ============================================================
// App.jsx - Root component: chỉ chứa Providers
// ============================================================
// Cấu trúc Provider (từ ngoài vào trong):
//   BrowserRouter → AuthProvider → DataProvider → AppRouter
//
// ĐỔI THỨ TỰ so với bản cũ: AuthProvider giờ ra NGOÀI DataProvider, vì
// DataProvider cần biết "đã đăng nhập chưa / là ai" (qua useAuth()) để
// quyết định lúc nào gọi API tải dữ liệu — ngược lại với bản cũ (Data tự
// đọc localStorage, không cần biết ai đang đăng nhập).
//
// Tách biệt:
//   App.jsx   → Provider layer
//   router.jsx → Routing logic
// ============================================================

import { BrowserRouter } from 'react-router-dom';
import { DataProvider }  from './contexts/DataContext';
import { AuthProvider }  from './contexts/AuthContext';
import { ToastContainer } from './components/ui';
import AppRouter from './router';

export default function App() {
  return (
    <BrowserRouter>
      {/* AuthProvider: đăng nhập/đăng xuất qua API thật (JWT) */}
      <AuthProvider>
        {/* DataProvider: tải + cache dữ liệu từ API sau khi đã có currentUser */}
        <DataProvider>
          {/* AppRouter: tất cả routes */}
          <AppRouter />
          {/* Toast notifications - hiển thị góc dưới phải */}
          <ToastContainer />
        </DataProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
