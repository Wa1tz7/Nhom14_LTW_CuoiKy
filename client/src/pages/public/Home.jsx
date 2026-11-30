import { Link } from 'react-router-dom'

const features = [
  { icon: '🏠', title: 'Phòng trống cập nhật', text: 'Xem danh sách phòng đang cho thuê, lọc theo giá và diện tích.' },
  { icon: '📞', title: 'Liên hệ nhanh', text: 'Gửi thông tin cho chủ trọ ngay trên trang, không cần đăng ký.' },
  { icon: '🔐', title: 'Quản lý minh bạch', text: 'Chủ trọ theo dõi hợp đồng, điện nước, hóa đơn và bảo trì; người thuê xem thông tin của mình.' },
]

export default function Home() {
  return (
    <div>
      <section style={{ textAlign: 'center', padding: '56px 16px 40px' }}>
        <h1 style={{ fontSize: 'clamp(1.8rem, 5vw, 2.8rem)', margin: '0 0 12px' }}>
          Tìm phòng trọ phù hợp, quản lý đơn giản
        </h1>
        <p style={{ maxWidth: 560, margin: '0 auto 24px', color: 'var(--theme-muted)' }}>
          Hệ thống quản lý phòng trọ cho chủ trọ và người thuê: từ xem phòng trống đến hợp đồng, điện nước và hóa đơn.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/rooms" className="btn btn-primary">Xem phòng trống</Link>
          <Link to="/contact" className="btn">Liên hệ chủ trọ</Link>
        </div>
      </section>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 16,
          maxWidth: 960,
          margin: '0 auto',
          padding: '0 16px 48px',
        }}
      >
        {features.map((f) => (
          <div
            key={f.title}
            style={{
              background: 'var(--theme-surface)',
              border: '1px solid var(--theme-border)',
              borderRadius: 12,
              padding: 20,
            }}
          >
            <div style={{ fontSize: 28 }}>{f.icon}</div>
            <h3 style={{ margin: '8px 0' }}>{f.title}</h3>
            <p style={{ margin: 0, color: 'var(--theme-muted)' }}>{f.text}</p>
          </div>
        ))}
      </section>
    </div>
  )
}