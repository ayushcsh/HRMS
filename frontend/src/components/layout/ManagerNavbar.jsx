import { useAuth } from '../../hooks/useAuth'
import NotificationDropdown from './NotificationDropdown'
import ProfileDropdown from './ProfileDropdown'

function ManagerNavbar() {
  const { user, logout } = useAuth()

  return (
    <header className="navbar">
      <div className="navbar-actions">
        <NotificationDropdown role="manager" viewAllPath="/manager/notifications" viewAllLabel="Open notifications" />
        <ProfileDropdown
          user={user}
          profilePath="/manager/profile"
          onLogout={logout}
          fallbackLabel="Manager User"
        />
      </div>
    </header>
  )
}

export default ManagerNavbar
