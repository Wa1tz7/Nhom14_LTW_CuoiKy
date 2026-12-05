import { Link } from 'react-router-dom'
import StatusBadge from './StatusBadge.jsx'
import { formatVND, formatArea } from '../../utils/format.js'

// room: { _id, name, rent, area, status, description, property: { name, address } }
export default function RoomCard({ room, to }) {
  return (
    <article className="room-card">
      <div className="room-card-top">
        <h3>{room.name}</h3>
        <StatusBadge status={room.status} />
      </div>
      {room.property && (
        <p className="room-card-prop">
          <strong>{room.property.name}</strong>
          <br />
          {room.property.address}
        </p>
      )}
      <div className="room-card-meta">
        <span className="room-card-rent">{formatVND(room.rent)}/tháng</span>
        <span>{formatArea(room.area)}</span>
      </div>
      {to && <Link to={to} className="btn btn-block">Xem chi tiết</Link>}
    </article>
  )
}
