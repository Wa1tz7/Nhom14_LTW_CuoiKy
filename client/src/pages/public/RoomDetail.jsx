import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Spinner, ErrorMessage, StatusBadge } from '../../components/common'
import { getPublicRoomById } from '../../services/publicRoomService.js'
import { formatVND, formatArea } from '../../utils/format.js'

export default function RoomDetail() {
  const { id } = useParams()
  const [room, setRoom] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    getPublicRoomById(id)
      .then((res) => !cancelled && setRoom(res.data))
      .catch((err) => !cancelled && setError(err.message || 'Không tải được phòng'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) return <Spinner />
  if (error) {
    return (
      <section>
        <ErrorMessage message={error} />
        <Link to="/rooms" className="btn btn-outline">← Về danh sách phòng</Link>
      </section>
    )
  }

  return (
    <section>
      <Link to="/rooms">← Danh sách phòng</Link>
      <h1 className="page-title" style={{ marginTop: 12 }}>Phòng {room.name}</h1>
      <div className="detail-card">
        <div className="detail-row"><span>Trạng thái</span><StatusBadge status={room.status} /></div>
        <div className="detail-row"><span>Giá thuê</span><strong>{formatVND(room.rent)}/tháng</strong></div>
        <div className="detail-row"><span>Diện tích</span><strong>{formatArea(room.area)}</strong></div>
        {room.property && (
          <>
            <div className="detail-row"><span>Nhà trọ</span><strong>{room.property.name}</strong></div>
            <div className="detail-row"><span>Địa chỉ</span><span>{room.property.address}</span></div>
          </>
        )}
        {room.description && <p>{room.description}</p>}
        <Link to={`/contact?room=${room._id}`} className="btn">Liên hệ thuê phòng này</Link>
      </div>
    </section>
  )
}
