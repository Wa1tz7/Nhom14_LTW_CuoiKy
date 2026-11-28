import { useEffect, useState } from 'react'
import { Table, Pagination, ErrorMessage } from '../../components/common'
import { getInquiries } from '../../services/inquiryService.js'

const LIMIT = 10

// Chủ trọ xem liên hệ của khách gắn với phòng thuộc nhà của mình (server đã lọc theo quyền sở hữu).
export default function InquiriesPage() {
  const [page, setPage] = useState(1)
  const [result, setResult] = useState({ data: [], page: 1, limit: LIMIT, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    getInquiries({ page, limit: LIMIT })
      .then((res) => !cancelled && setResult(res))
      .catch((err) => !cancelled && setError(err.message || 'Không tải được danh sách liên hệ'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [page, reloadKey])

  const columns = [
    { key: 'createdAt', header: 'Thời gian', render: (r) => new Date(r.createdAt).toLocaleString('vi-VN') },
    { key: 'name', header: 'Họ tên' },
    { key: 'phone', header: 'Điện thoại' },
    { key: 'email', header: 'Email', render: (r) => r.email || '—' },
    {
      key: 'room',
      header: 'Phòng quan tâm',
      render: (r) =>
        r.room ? `${r.room.name}${r.room.property?.name ? ` – ${r.room.property.name}` : ''}` : '—',
    },
    { key: 'message', header: 'Nội dung' },
  ]

  return (
    <section>
      <h1 className="page-title">Liên hệ từ khách</h1>
      <p className="page-sub">Chỉ hiện các liên hệ gắn với phòng thuộc nhà trọ của bạn.</p>
      <ErrorMessage message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      <Table
        columns={columns}
        rows={result.data}
        loading={loading}
        emptyText="Chưa có liên hệ nào"
      />
      <Pagination page={result.page} limit={result.limit} total={result.total} onChange={setPage} />
    </section>
  )
}
