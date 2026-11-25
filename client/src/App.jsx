import { Routes, Route } from 'react-router-dom'
import Layout from './components/layout/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'

import Home from './pages/public/Home.jsx'
import PublicRooms from './pages/public/PublicRooms.jsx'
import Contact from './pages/public/Contact.jsx'
import Login from './pages/auth/Login.jsx'
import Register from './pages/auth/Register.jsx'
import LandlordHome from './pages/landlord/LandlordHome.jsx'
import TenantHome from './pages/tenant/TenantHome.jsx'
import DashboardPage from './pages/dashboard/DashboardPage.jsx'
import NotFound from './pages/NotFound.jsx'
import RoomDetail from './pages/public/RoomDetail.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="rooms" element={<PublicRooms />} />
        <Route path="contact" element={<Contact />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="rooms/:id" element={<RoomDetail />} />
      </Route>

      <Route element={<Layout withSidebar />}>
        <Route
          path="landlord"
          element={
            <ProtectedRoute allowedRoles={['landlord']}>
              <LandlordHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="tenant"
          element={
            <ProtectedRoute allowedRoles={['tenant']}>
              <TenantHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="dashboard"
          element={
            <ProtectedRoute allowedRoles={['landlord']}>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
