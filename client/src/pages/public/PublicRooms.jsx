import { useEffect, useState } from 'react'
import { FilterBar, RoomCard, Pagination, Spinner, ErrorMessage } from '../../components/common'
import useDebounce from '../../hooks/useDebounce.js'
import { getPublicRooms } from '../../services/publicRoomService.js'

const EMPTY_FILTERS = { minRent: '', maxRent: '', minArea: '', maxArea: '' }
const LIMIT = 6

export default function PublicRooms() {
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState({ data: [], page: 1, limit: LIMIT, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  // Chờ người dùng ngừng gõ 500ms mới gọi lại danh sách
  const debounced = useDebounce(filters, 500)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    getPublicRooms({ ...debounced, page, limit: LIMIT })
      .then((res) => !cancelled && setResult(res))
      .catch((err) => !cancelled && setError(err.message || 'Không tải được danh sách phòng'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [debounced, page, reloadKey])

  const handleChange = (field, value) => {
    setFilters((f) => ({ ...f, [field]: value }))
    setPage(1)
  }

  return (
    <section>
      <h1 className="page-title">Phòng trống</h1>
      <p className="page-sub">Lọc theo giá thuê và diện tích để tìm phòng phù hợp.</p>

      <FilterBar values={filters} onChange={handleChange} onReset={() => { setFilters(EMPTY_FILTERS); setPage(1) }} />

      <ErrorMessage message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      {loading ? (
        <Spinner />
      ) : result.data.length === 0 && !error ? (
        <div className="empty-state">Không có phòng nào phù hợp bộ lọc.</div>
      ) : (
        <div className="card-grid">
          {result.data.map((room) => (
            <RoomCard key={room._id} room={room} to={`/rooms/${room._id}`} />
          ))}
        </div>
      )}

      <Pagination page={result.page} limit={result.limit} total={result.total} onChange={setPage} />
    </section>
  )
}
