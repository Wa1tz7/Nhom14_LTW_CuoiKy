import { Outlet } from 'react-router-dom'
import Navbar from './Navbar.jsx'
import Sidebar from './Sidebar.jsx'
import Footer from './Footer.jsx'

export default function Layout({ withSidebar = false }) {
  return (
    <div className="app">
      <Navbar />
      <div className="app-body">
        {withSidebar && <Sidebar />}
        <main className="app-main">
          <Outlet />
        </main>
      </div>
      <Footer />
    </div>
  )
}
