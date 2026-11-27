import { NavLink, useLocation } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'

const menus = {
  landlord: [
    { to: '/landlord', label: 'Nhà & phòng', end: true },
    { to: '/landlord/agreements', label: 'Hợp đồng' },
    { to: '/landlord/readings', label: 'Điện nước' },
    { to: '/landlord/bills', label: 'Hóa đơn' },
    { to: '/landlord/maintenance', label: 'Bảo trì' },
    { to: '/landlord/inquiries', label: 'Liên hệ khách' },
    { to: '/dashboard', label: 'Dashboard' },
  ],
  tenant: [{ to: '/tenant', label: 'Phòng của tôi', end: true }],
}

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
