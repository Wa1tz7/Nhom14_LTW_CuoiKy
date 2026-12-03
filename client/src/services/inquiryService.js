import apiClient from './apiClient'

// Khách gửi liên hệ (không cần đăng nhập). payload: { name, phone, email, message, room? }
export function postInquiry(payload) {
  return apiClient('/public/inquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

// Chủ trọ xem liên hệ gắn với phòng thuộc nhà của mình. Trả về { data, page, limit, total }.
export function getInquiries({ page = 1, limit = 10 } = {}) {
  return apiClient(`/inquiries?page=${page}&limit=${limit}`)
}
