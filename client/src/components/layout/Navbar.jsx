import { NavLink, Link } from 'react-router-dom'

const links = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/rooms', label: 'Phòng trống' },
  { to: '/contact', label: 'Liên hệ' },
]

export default function Navbar() {
  const cls = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')
  return (
    <header className="navbar">
      <Link to="/" className="brand">🏠 Quản lý phòng trọ</Link>
      <nav className="nav-links">
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={cls}>
            {l.label}
          </NavLink>
        ))}
      </nav>
      <div className="nav-actions">
        {/* TODO (B): đổi theo trạng thái đăng nhập (tên user + Đăng xuất) */}
        <NavLink to="/login" className={cls}>Đăng nhập</NavLink>
        <NavLink to="/register" className="btn">Đăng ký</NavLink>
      </div>
    </header>
  )
}
