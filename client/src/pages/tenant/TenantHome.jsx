import { Link } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'

const shortcuts = [
  { to: '/tenant/room', icon: '🏠', title: 'Phòng của tôi', text: 'Xem thông tin phòng và hợp đồng đang thuê.' },
  { to: '/tenant/bills', icon: '🧾', title: 'Hóa đơn', text: 'Xem hóa đơn hằng tháng và tình trạng thanh toán.' },
  { to: '/tenant/maintenance', icon: '🛠️', title: 'Bảo trì', text: 'Gửi yêu cầu sửa chữa và theo dõi xử lý.' },
]

export default function TenantHome() {
  const { user } = useAuth()

  return (
    <div>
      <h1>Xin chào{user?.name ? `, ${user.name}` : ''}</h1>
      <p style={{ color: 'var(--theme-muted)', marginBottom: 24 }}>
        Đây là khu vực dành cho người thuê. Chọn một mục bên dưới hoặc dùng menu bên trái.
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 16,
        }}
      >
        {shortcuts.map((s) => (
          <Link
            key={s.to}
            to={s.to}
            style={{
              display: 'block',
              background: 'var(--theme-surface)',
              border: '1px solid var(--theme-border)',
              borderRadius: 12,
              padding: 20,
              color: 'inherit',
              textDecoration: 'none',
            }}
          >
            <div style={{ fontSize: 28 }}>{s.icon}</div>
            <h3 style={{ margin: '8px 0' }}>{s.title}</h3>
            <p style={{ margin: 0, color: 'var(--theme-muted)' }}>{s.text}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}