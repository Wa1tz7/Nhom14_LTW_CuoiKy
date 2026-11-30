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
import LandlordBillsPage from './pages/landlord/LandlordBillsPage.jsx'
import LandlordMaintenancePage from './pages/landlord/LandlordMaintenancePage.jsx'
import LandlordAgreementsPage from './pages/landlord/LandlordAgreementsPage.jsx'
import LandlordReadingsPage from './pages/landlord/LandlordReadingsPage.jsx'
import TenantRoomPage from './pages/tenant/TenantRoomPage.jsx'
import TenantBillsPage from './pages/tenant/TenantBillsPage.jsx'
import TenantMaintenancePage from './pages/tenant/TenantMaintenancePage.jsx'

const landlordOnly = (element) => (
  <ProtectedRoute allowedRoles={['landlord']}>{element}</ProtectedRoute>
)
const tenantOnly = (element) => (
  <ProtectedRoute allowedRoles={['tenant']}>{element}</ProtectedRoute>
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
        <Route path="landlord/agreements" element={landlordOnly(<LandlordAgreementsPage />)} />
        <Route path="landlord/readings" element={landlordOnly(<LandlordReadingsPage />)} />
        <Route path="landlord/bills" element={landlordOnly(<LandlordBillsPage />)} />
        <Route path="landlord/maintenance" element={landlordOnly(<LandlordMaintenancePage />)} />
        <Route path="tenant" element={tenantOnly(<TenantHome />)} />
        <Route path="tenant/room" element={tenantOnly(<TenantRoomPage />)} />
        <Route path="tenant/bills" element={tenantOnly(<TenantBillsPage />)} />
        <Route path="tenant/maintenance" element={tenantOnly(<TenantMaintenancePage />)} />
        <Route path="dashboard" element={landlordOnly(<DashboardPage />)} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
 