import { useAuth } from '../../hooks/useAuth'
import NotificationDropdown from './NotificationDropdown'
import ProfileDropdown from './ProfileDropdown'

function EmployeeNavbar() {
  const auth = useAuth()
  const user = auth?.user || null
  const logout = auth?.logout || (() => {})

  return (
    <header className="navbar">
      <div className="navbar-actions">
        <NotificationDropdown role="employee" viewAllPath="/employee/notifications" viewAllLabel="Open notifications" />
        <ProfileDropdown
          user={user}
          profilePath="/employee/profile"
          onLogout={logout}
          fallbackLabel="Employee"
        />
      </div>
    </header>
  )
}

export default EmployeeNavbar
