import { Routes, Route } from 'react-router-dom'
import Layout from './components/layout/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'

import Home from './pages/public/Home.jsx'
import PublicRooms from './pages/public/PublicRooms.jsx'
import RoomDetail from './pages/public/RoomDetail.jsx'
import Contact from './pages/public/Contact.jsx'
import Login from './pages/auth/Login.jsx'
import Register from './pages/auth/Register.jsx'
import LandlordHome from './pages/landlord/LandlordHome.jsx'
import InquiriesPage from './pages/landlord/InquiriesPage.jsx'
import TenantHome from './pages/tenant/TenantHome.jsx'
import DashboardPage from './pages/dashboard/DashboardPage.jsx'
import NotFound from './pages/NotFound.jsx'

// Hợp đồng và Điện nước (Minh làm trên nhánh feature/landlord-agreements-readings).
// Sau khi merge nhánh đó: sửa đúng tên/đường dẫn file trong pages/landlord/ rồi bỏ comment
// 2 dòng import dưới và 2 <Route> bên dưới (và 2 dòng trong Sidebar.jsx).
// import AgreementsPage from './pages/landlord/AgreementsPage.jsx'
// import ReadingsPage from './pages/landlord/ReadingsPage.jsx'

const landlordOnly = (element) => (
  <ProtectedRoute allowedRoles={['landlord']}>{element}</ProtectedRoute>
)

export default function App() {
  return (
    <Routes>
      {/* Khu công khai: Navbar + Footer */}
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="rooms" element={<PublicRooms />} />
        <Route path="rooms/:id" element={<RoomDetail />} />
        <Route path="contact" element={<Contact />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
      </Route>

      {/* Khu quản lý: Navbar + Sidebar */}
      <Route element={<Layout withSidebar />}>
        <Route path="landlord" element={landlordOnly(<LandlordHome />)} />
        <Route path="landlord/inquiries" element={landlordOnly(<InquiriesPage />)} />
        {/* <Route path="landlord/agreements" element={landlordOnly(<AgreementsPage />)} /> */}
        {/* <Route path="landlord/readings" element={landlordOnly(<ReadingsPage />)} /> */}
        <Route
          path="tenant"
          element={
            <ProtectedRoute allowedRoles={['tenant']}>
              <TenantHome />
            </ProtectedRoute>
          }
        />
        <Route path="dashboard" element={landlordOnly(<DashboardPage />)} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
