import { Routes, Route } from 'react-router-dom'
import Layout from './components/layout/Layout.jsx'

import Home from './pages/public/Home.jsx'
import PublicRooms from './pages/public/PublicRooms.jsx'
import Contact from './pages/public/Contact.jsx'
import Login from './pages/auth/Login.jsx'
import Register from './pages/auth/Register.jsx'
import LandlordHome from './pages/landlord/LandlordHome.jsx'
import TenantHome from './pages/tenant/TenantHome.jsx'
import DashboardPage from './pages/dashboard/DashboardPage.jsx'
import NotFound from './pages/NotFound.jsx'

export default function App() {
  return (
    <Routes>
      {/* Khu công khai: Navbar + Footer */}
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="rooms" element={<PublicRooms />} />
        <Route path="contact" element={<Contact />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
      </Route>

      {/* Khu quản lý: Navbar + Sidebar */}
      <Route element={<Layout withSidebar />}>
        <Route path="landlord" element={<LandlordHome />} />
        <Route path="tenant" element={<TenantHome />} />
        <Route path="dashboard" element={<DashboardPage />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
