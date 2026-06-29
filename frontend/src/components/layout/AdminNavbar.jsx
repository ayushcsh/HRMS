import { Building2, Menu } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import NotificationDropdown from './NotificationDropdown'
import ProfileDropdown from './ProfileDropdown'

function AdminNavbar({ onMenuToggle, company }) {
  const { user, logout } = useAuth()
  const companyName = company?.companyName || 'Company Workspace'
  const companyCode = company?.companyCode || ''

  return (
    <header className="navbar admin-navbar">
      <button
        type="button"
        className="sidebar-toggle-btn mobile-menu-btn"
        onClick={onMenuToggle}
        aria-label="Open navigation menu"
        title="Open navigation menu"
      >
        <Menu size={18} />
      </button>
      <div className="admin-company-context" title={companyName}>
        <span className="admin-company-icon"><Building2 size={16} /></span>
        <span className="admin-company-copy">
          <strong>{companyName}</strong>
          {companyCode ? <small>{companyCode}</small> : null}
        </span>
      </div>
      <div className="navbar-actions navbar-actions-left">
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
