import { Menu } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import NotificationDropdown from './NotificationDropdown'
import ProfileDropdown from './ProfileDropdown'

function Navbar({ onMenuToggle }) {
  const { user, logout } = useAuth()

  return (
    <header className="navbar superadmin-navbar">
      <button
        type="button"
        className="sidebar-toggle-btn mobile-menu-btn"
        onClick={onMenuToggle}
        aria-label="Open navigation menu"
        title="Open navigation menu"
      >
        <Menu size={18} />
      </button>
      <div className="navbar-actions navbar-actions-right">
        <NotificationDropdown role="super_admin" viewAllPath="/super-admin/notifications" viewAllLabel="Open notifications" />
        <ProfileDropdown
          user={user}
          profilePath="/super-admin/profile"
          onLogout={logout}
          fallbackLabel="Guest"
        />
      </div>
    </header>
  )
}

export default Navbar
