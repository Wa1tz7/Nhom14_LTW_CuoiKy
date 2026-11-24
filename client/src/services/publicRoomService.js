import { MOCK_ROOMS } from './mockRooms.js'

// Đổi thành false khi backend có GET /api/public/rooms và đã nối apiClient của B
const USE_MOCK = true

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const num = (v) => (v === '' || v == null ? null : Number(v))

// Trả về đúng dạng chuẩn của nhóm: { data: [], page, limit, total }
export async function getPublicRooms({ minRent, maxRent, minArea, maxArea, page = 1, limit = 6 } = {}) {
  if (USE_MOCK) {
    await wait(300)
    const lo = { rent: num(minRent), area: num(minArea) }
    const hi = { rent: num(maxRent), area: num(maxArea) }
    const filtered = MOCK_ROOMS.filter(
      (r) =>
        r.status === 'vacant' &&
        (lo.rent == null || r.rent >= lo.rent) &&
        (hi.rent == null || r.rent <= hi.rent) &&
        (lo.area == null || r.area >= lo.area) &&
        (hi.area == null || r.area <= hi.area)
    )
    const start = (page - 1) * limit
    return { data: filtered.slice(start, start + limit), page, limit, total: filtered.length }
  }
  // TODO: gọi apiClient của B, ví dụ:
  // const qs = new URLSearchParams({ minRent, maxRent, minArea, maxArea, page, limit })
  // return apiClient.get(`/public/rooms?${qs}`)
  throw new Error('Chưa nối API')
}

export async function getPublicRoomById(id) {
  if (USE_MOCK) {
    await wait(200)
    const room = MOCK_ROOMS.find((r) => r._id === id)
    if (!room) throw new Error('Không tìm thấy phòng')
    return { data: room }
  }
  // TODO: apiClient.get(`/public/rooms/${id}`)
  throw new Error('Chưa nối API')
}
