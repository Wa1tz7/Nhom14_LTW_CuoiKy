import { NavLink, useLocation } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'

const menus = {
  landlord: [
    { to: '/landlord', label: 'Nhà & phòng', end: true },
    // Bỏ comment 2 dòng dưới sau khi đã gắn route /landlord/agreements và /landlord/readings trong App.jsx
    // { to: '/landlord/agreements', label: 'Hợp đồng' },
    // { to: '/landlord/readings', label: 'Điện nước' },
    { to: '/landlord/inquiries', label: 'Liên hệ khách' },
    { to: '/dashboard', label: 'Dashboard' },
  ],
  tenant: [{ to: '/tenant', label: 'Phòng của tôi', end: true }],
}

// Menu theo vai trò của người đăng nhập; nếu chưa có user thì đoán theo đường dẫn.
export default function Sidebar() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const role = user?.role || (pathname.startsWith('/tenant') ? 'tenant' : 'landlord')
  const items = menus[role] || menus.landlord

  return (
    <aside className="sidebar">
      <ul>
        {items.map((i) => (
          <li key={i.to}>
            <NavLink
              to={i.to}
              end={i.end}
              className={({ isActive }) => (isActive ? 'side-link active' : 'side-link')}
            >
              {i.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </aside>
  )
}
