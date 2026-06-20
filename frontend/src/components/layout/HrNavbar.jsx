import { useAuth } from '../../hooks/useAuth'
import NotificationDropdown from './NotificationDropdown'
import ProfileDropdown from './ProfileDropdown'

function HrNavbar() {
  const { user, logout } = useAuth()

  return (
    <header className="navbar">
      <div className="navbar-actions">
        <NotificationDropdown role="hr" viewAllPath="/hr/notifications" viewAllLabel="Open notifications" />
        <ProfileDropdown
          user={user}
          profilePath="/hr/profile"
          onLogout={logout}
          fallbackLabel="HR User"
        />
      </div>
    </header>
  )
}

export default HrNavbar
