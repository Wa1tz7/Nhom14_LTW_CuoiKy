const USE_MOCK = true
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// payload: { name, phone, email, message, room? }
export async function postInquiry(payload) {
  if (USE_MOCK) {
    await wait(500)
    return { data: { _id: `mock-${Date.now()}`, ...payload } }
  }
  // TODO: apiClient.post('/public/inquiries', payload)
  throw new Error('Chưa nối API')
}
