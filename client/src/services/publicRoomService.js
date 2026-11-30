import apiClient from './apiClient'

export function getPublicRooms({ minRent, maxRent, minArea, maxArea, page = 1, limit = 6 } = {}) {
  const qs = new URLSearchParams()
  Object.entries({ minRent, maxRent, minArea, maxArea }).forEach(([key, value]) => {
    if (value !== '' && value != null) qs.set(key, value)
  })
  qs.set('page', page)
  qs.set('limit', limit)
  return apiClient(`/public/rooms?${qs.toString()}`)
}
export function getPublicRoomById(id) {
  return apiClient(`/public/rooms/${encodeURIComponent(id)}`)
}
