import apiClient from './apiClient'

// Chỉ dành cho chủ trọ (cần đăng nhập). Dữ liệu đã được server lọc theo chủ trọ đang đăng nhập.

// { data: { total, rooms: [...] } }
export const getVacant = () => apiClient('/dashboard/vacant')

// { data: [ { room, roomName, propertyName, totalDebt, billCount, months } ], total }
export const getOutstanding = () => apiClient('/dashboard/outstanding')

// Có month (YYYY-MM): { data: { month, revenue, billCount } }
// Không có month:     { data: [ { month, revenue, billCount }, ... ] }
export const getRevenue = (month) =>
  apiClient(month ? `/dashboard/revenue?month=${encodeURIComponent(month)}` : '/dashboard/revenue')
