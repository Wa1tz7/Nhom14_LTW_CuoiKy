import { NavLink, Link, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import ThemeToggle from '../common/ThemeToggle.jsx'

const links = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/rooms', label: 'Phòng trống' },
  { to: '/contact', label: 'Liên hệ' },
]

export default function Navbar() {
  const { user, isAuthenticated, isLandlord, loading, logout } = useAuth()
  const navigate = useNavigate()
  const cls = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')

  const handleLogout = () => {
    logout()
    navigate('/')
  }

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
        <ThemeToggle />
        {loading ? null : isAuthenticated ? (
          <>
            <NavLink to={isLandlord ? '/landlord' : '/tenant'} className={cls}>
              Khu quản lý
            </NavLink>
            <span className="nav-user">
              {user?.name} ({isLandlord ? 'chủ trọ' : 'người thuê'})
            </span>
            <button type="button" className="btn btn-outline" onClick={handleLogout}>
              Đăng xuất
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login" className={cls}>Đăng nhập</NavLink>
            <NavLink to="/register" className="btn">Đăng ký</NavLink>
          </>
        )}
      </div>
    </header>
  )
}