import { Menu } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import NotificationDropdown from './NotificationDropdown'
import ProfileDropdown from './ProfileDropdown'

function AdminNavbar({ onMenuToggle }) {
  const { user, logout } = useAuth()

  return (
    <header className="navbar">
      <button
        type="button"
        className="sidebar-toggle-btn mobile-menu-btn"
        onClick={onMenuToggle}
        aria-label="Open navigation menu"
        title="Open navigation menu"
      >
        <Menu size={18} />
      </button>
      <div className="navbar-actions">
        <NotificationDropdown role="admin" viewAllPath="/admin/dashboard" viewAllLabel="Open dashboard" />
        <ProfileDropdown
          user={user}
          profilePath="/admin/profile"
          onLogout={logout}
          fallbackLabel="Company Admin"
        />
      </div>
    </header>
  )
}

export default AdminNavbar
