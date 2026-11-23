import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

// Custom hook useAuth giúp các components dễ dàng truy cập trạng thái xác thực
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  }
  return context;
};

export default useAuth;
