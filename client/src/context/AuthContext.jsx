import { createContext, useState, useEffect } from 'react';
import apiClient from '../services/apiClient';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);

  // Khi tải lại trang: Nếu có token trong localStorage thì gọi /auth/me để xác thực phiên
  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('token');
      if (storedToken) {
        try {
          const res = await apiClient('/auth/me');
          if (res && res.data && res.data.user) {
            setUser(res.data.user);
          }
        } catch (err) {
          console.error('Lỗi kiểm tra phiên đăng nhập:', err);
          logout();
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  // Hàm đăng nhập: gọi API /auth/login, lưu token & user vào state và localStorage
  const login = async (email, password) => {
    const res = await apiClient('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (res && res.data) {
      const { user: userData, token: userToken } = res.data;
      setUser(userData);
      setToken(userToken);
      localStorage.setItem('token', userToken);
      localStorage.setItem('user', JSON.stringify(userData));
      return userData;
    }
  };

  // Hàm đăng ký: gọi API /auth/register (mặc định chỉ tạo tenant)
  const register = async (name, email, password) => {
    const res = await apiClient('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });

    if (res && res.data) {
      const { user: userData, token: userToken } = res.data;
      setUser(userData);
      setToken(userToken);
      localStorage.setItem('token', userToken);
      localStorage.setItem('user', JSON.stringify(userData));
      return userData;
    }
  };

  // Hàm đăng xuất: xóa sạch trạng thái và localStorage
  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!user,
    isLandlord: user?.role === 'landlord',
    isTenant: user?.role === 'tenant',
    login,
    register,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
