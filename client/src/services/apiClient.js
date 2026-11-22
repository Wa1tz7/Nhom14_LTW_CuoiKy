// Dịch vụ gọi API tập trung theo đúng hợp đồng và quy ước của nhóm:
// 1. Tự động gắn Header Authorization: Bearer <JWT> từ localStorage nếu có.
// 2. Bắt lỗi 401 (chưa đăng nhập hoặc token hết hạn): Xóa sạch session (token, user) trong localStorage và chuyển hướng về /login.
// 3. Bắt lỗi 403 (không có quyền): Ném lỗi "Không có quyền", TUYỆT ĐỐI KHÔNG logout theo đúng quy ước.
// 4. Mọi người trong nhóm dùng chung qua apiClient, không ai tự ý tạo axios/fetch riêng lẻ.

const BASE_URL = '/api';

export const apiClient = async (endpoint, options = {}) => {
  const token = localStorage.getItem('token');

  // Khởi tạo headers mặc định (nếu gửi JSON)
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  // Nếu body là FormData (ví dụ upload file của C), browser tự đặt Content-Type multipart/form-data
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  // Tự động gắn Bearer token
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers
  };

  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, config);

    // Parse json an toàn
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      // Xử lý 401: Hết phiên đăng nhập -> xóa token và về /login
      if (response.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
        const err = new Error(data.error || 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
        err.status = 401;
        throw err;
      }

      // Xử lý 403: Không có quyền truy cập -> báo lỗi, KHÔNG logout
      if (response.status === 403) {
        const err = new Error(data.error || 'Bạn không có quyền thực hiện thao tác này');
        err.status = 403;
        throw err;
      }

      // Các mã lỗi khác (400, 404, 409, 500)
      const err = new Error(data.error || `Yêu cầu thất bại với mã lỗi ${response.status}`);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  } catch (error) {
    throw error;
  }
};

export default apiClient;
