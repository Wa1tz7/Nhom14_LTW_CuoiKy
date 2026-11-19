import { NavLink, useLocation } from 'react-router-dom'

const menus = {
  landlord: [
    { to: '/landlord', label: 'Tổng quan', end: true },
    { to: '/dashboard', label: 'Dashboard' },
  ],
  tenant: [{ to: '/tenant', label: 'Phòng của tôi', end: true }],
}

export default function Sidebar() {
  const { pathname } = useLocation()
  const items = pathname.startsWith('/tenant') ? menus.tenant : menus.landlord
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
