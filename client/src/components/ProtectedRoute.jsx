import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

// Component bảo vệ trang theo vai trò (role)
// - roles: mảng các vai trò được phép truy cập, ví dụ: ['landlord'] hoặc ['tenant']
export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>Đang tải...</div>;
  }

  // 1. Chưa đăng nhập -> Điều hướng về /login và lưu lại trang đang muốn vào (from)
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 2. Đã đăng nhập nhưng không đúng vai trò (role) -> Báo lỗi 403 không có quyền
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: '#dc2626' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>403 - Không có quyền truy cập</h2>
        <p>Tài khoản của bạn ({user?.role}) không có quyền truy cập vào chức năng này.</p>
      </div>
    );
  }

  return children;
}
