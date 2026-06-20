import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { Bell, Clock3, LockKeyhole, MonitorSmartphone, RefreshCw, ShieldCheck } from 'lucide-react'
import { changeManagerPassword, getManagerLoginActivity, logoutManagerOtherDevices } from '../../api/managerProfileApi'

const SETTINGS_STORAGE_KEY = 'manager_settings_preferences_v1'

const defaultPreferences = {
  notifications: {
    leaveRequests: true,
    attendanceAlerts: true,
    payrollAlerts: true,
    policyUpdates: false
  },
  ui: {
    compactTables: false,
    autoRefreshDashboard: true
  }
}

const loadPreferences = () => {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return defaultPreferences
    const parsed = JSON.parse(raw)
    return {
      notifications: { ...defaultPreferences.notifications, ...(parsed?.notifications || {}) },
      ui: { ...defaultPreferences.ui, ...(parsed?.ui || {}) }
    }
  } catch {
    return defaultPreferences
  }
}

function ManagerSettingsPage() {
  const [submitting, setSubmitting] = useState(false)
  const [activityLoading, setActivityLoading] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [preferences, setPreferences] = useState(defaultPreferences)
  const [initialPreferences, setInitialPreferences] = useState(defaultPreferences)
  const [activity, setActivity] = useState([])
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })

  const hasPreferenceChanges = useMemo(
    () => JSON.stringify(preferences) !== JSON.stringify(initialPreferences),
    [preferences, initialPreferences]
  )

  const preferenceGroups = [
    {
      title: 'Notification Preferences',
      subtitle: 'Choose the alerts you want to receive.',
      items: [
        { key: 'leaveRequests', label: 'Leave Request Alerts', hint: 'Requests, approvals, and status changes.', icon: Bell },
        { key: 'attendanceAlerts', label: 'Attendance Alerts', hint: 'Late marks, check-ins, and attendance events.', icon: Clock3 },
        { key: 'payrollAlerts', label: 'Payroll Alerts', hint: 'Salary slips and payroll-related updates.', icon: MonitorSmartphone },
        { key: 'policyUpdates', label: 'Policy Updates', hint: 'Company policy changes and notices.', icon: ShieldCheck }
      ]
    },
    {
      title: 'Workspace Preferences',
      subtitle: 'Tune the way your dashboard behaves.',
      items: [
        { key: 'compactTables', label: 'Compact Tables', hint: 'Show denser tables for faster scanning.', icon: LockKeyhole, group: 'ui' },
        { key: 'autoRefreshDashboard', label: 'Auto-refresh Dashboard', hint: 'Keep dashboard metrics up to date.', icon: RefreshCw, group: 'ui' }
      ]
    }
  ]

  const showMessage = (type, text) => {
    setMessage({ type, text })
  }

  const loadLoginActivity = async () => {
    setActivityLoading(true)
    try {
      const payload = await getManagerLoginActivity()
      setActivity(Array.isArray(payload?.data) ? payload.data : [])
    } catch (err) {
      showMessage('error', err?.response?.data?.message || 'Failed to load login activity')
      setActivity([])
    } finally {
      setActivityLoading(false)
    }
  }

  useEffect(() => {
    const next = loadPreferences()
    setPreferences(next)
    setInitialPreferences(next)
    loadLoginActivity()
  }, [])

  useEffect(() => {
    if (!message.text) return undefined
    const timer = setTimeout(() => setMessage({ type: '', text: '' }), 2600)
    return () => clearTimeout(timer)
  }, [message])

  const savePreferences = () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(preferences))
    setInitialPreferences(preferences)
    showMessage('success', 'Settings saved successfully')
  }

  const updatePassword = async () => {
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      return showMessage('error', 'All password fields are required')
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      return showMessage('error', 'New password and confirm password do not match')
    }
    if (passwordForm.newPassword.length < 8) {
      return showMessage('error', 'Password must be at least 8 characters')
    }

    setSubmitting(true)
    try {
      const payload = await changeManagerPassword(passwordForm)
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      showMessage('success', payload?.message || 'Password updated successfully')
    } catch (err) {
      showMessage('error', err?.response?.data?.message || 'Failed to update password')
    } finally {
      setSubmitting(false)
    }
  }

  const logoutOthers = async () => {
    setSubmitting(true)
    try {
      const payload = await logoutManagerOtherDevices()
      showMessage('success', payload?.message || 'Logged out from other devices')
      await loadLoginActivity()
    } catch (err) {
      showMessage('error', err?.response?.data?.message || 'Failed to logout from other devices')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="section-layout manager-settings-page">
      <PageHeader
        title="Settings"
        description="Manage notifications, password security, and signed-in devices."
        breadcrumb={['Manager Portal', 'Settings']}
      />

      {message.text ? (
        <div className={`toast ${message.type === 'success' ? 'toast-success' : 'toast-error'}`}>
          {message.text}
        </div>
      ) : null}

      <div className="panel manager-settings-hero">
        <div className="manager-settings-hero-copy">
          <span className="manager-settings-kicker">Security and preferences</span>
          <h3>Keep your manager workspace organized and secure.</h3>
          <p>Adjust alerts, protect your account, and review your active sessions from one polished place.</p>
        </div>
        <div className="manager-settings-hero-actions">
          <div className="manager-settings-pill">
            <MonitorSmartphone size={14} />
            <span>{activity.length} session events</span>
          </div>
          <Button variant="ghost" className="manager-settings-refresh-btn" onClick={loadLoginActivity} disabled={activityLoading || submitting}>
            <RefreshCw size={14} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="panel modal-form manager-settings-panel">
        <div className="panel-head manager-settings-panel-head">
          <div>
            <h3>Notification Preferences</h3>
            <div className="panel-subtext">Pick the updates you want to receive in your dashboard.</div>
          </div>
          <span className="manager-settings-count">{Object.values(preferences.notifications).filter(Boolean).length} enabled</span>
        </div>
        <div className="manager-settings-notification-grid">
          {preferenceGroups[0].items.map((item) => {
            const Icon = item.icon
            return (
              <label key={item.key} className={`manager-settings-toggle ${preferences.notifications[item.key] ? 'is-active' : ''}`}>
                <span className="manager-settings-toggle-icon"><Icon size={16} /></span>
                <span className="manager-settings-toggle-copy">
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </span>
                <span className="manager-settings-switch">
                  <input
                    type="checkbox"
                    checked={preferences.notifications[item.key]}
                    onChange={(e) => setPreferences((p) => ({ ...p, notifications: { ...p.notifications, [item.key]: e.target.checked } }))}
                  />
                </span>
              </label>
            )
          })}
        </div>

        <div className="panel-head manager-settings-subhead" style={{ marginTop: 14 }}>
          <div>
            <h3>Workspace Preferences</h3>
            <div className="panel-subtext">These options change how the manager panel feels.</div>
          </div>
        </div>
        <div className="manager-settings-notification-grid">
          {preferenceGroups[1].items.map((item) => {
            const Icon = item.icon
            return (
              <label key={item.key} className={`manager-settings-toggle ${preferences.ui[item.key] ? 'is-active' : ''}`}>
                <span className="manager-settings-toggle-icon"><Icon size={16} /></span>
                <span className="manager-settings-toggle-copy">
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </span>
                <span className="manager-settings-switch">
                  <input
                    type="checkbox"
                    checked={preferences.ui[item.key]}
                    onChange={(e) => setPreferences((p) => ({ ...p, ui: { ...p.ui, [item.key]: e.target.checked } }))}
                  />
                </span>
              </label>
            )
          })}
        </div>

        <div className="actions-row manager-settings-actions">
          <Button className="manager-settings-primary-btn" onClick={savePreferences} disabled={!hasPreferenceChanges}>Save Settings</Button>
        </div>
      </div>

      <div className="panel modal-form manager-settings-panel">
        <div className="panel-head manager-settings-panel-head">
          <div>
            <h3>Change Password</h3>
            <div className="panel-subtext">Use a strong password to protect your account.</div>
          </div>
          <span className="manager-settings-count manager-settings-count--secure">Protected</span>
        </div>
        <div className="manager-settings-password-grid">
          <label className="form-input-wrap"><span>Current Password</span><input className="form-input" type="password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))} /></label>
          <label className="form-input-wrap"><span>New Password</span><input className="form-input" type="password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))} /></label>
          <label className="form-input-wrap manager-settings-password-full"><span>Confirm Password</span><input className="form-input" type="password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))} /></label>
        </div>
        <div className="actions-row manager-settings-actions">
          <Button className="manager-settings-primary-btn" onClick={updatePassword} disabled={submitting}>{submitting ? 'Updating...' : 'Update Password'}</Button>
        </div>
      </div>

      <div className="panel manager-settings-panel">
        <div className="panel-head manager-settings-panel-head">
          <div>
            <h3>Active Sessions / Devices</h3>
            <div className="panel-subtext">See where your account is currently signed in.</div>
          </div>
          <span className="manager-settings-count">{activity.length} events</span>
        </div>
        {activityLoading ? <p>Loading session activity...</p> : null}
        {!activityLoading && activity.length === 0 ? <EmptyState title="No login activity" description="Recent login events will appear here." /> : null}
        {!activityLoading && activity.length > 0 ? (
          <div className="table-wrap manager-settings-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Message</th>
                  <th>IP Address</th>
                  <th>User Agent</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {activity.map((row) => (
                  <tr key={row.id}>
                    <td>{row.action || '-'}</td>
                    <td>{row.message || '-'}</td>
                    <td>{row.ipAddress || '-'}</td>
                    <td>{row.userAgent || '-'}</td>
                    <td>{row.createdAt ? String(row.createdAt).slice(0, 19).replace('T', ' ') : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <div className="actions-row manager-settings-actions">
          <Button variant="danger" className="manager-settings-danger-btn" onClick={logoutOthers} disabled={submitting}>{submitting ? 'Processing...' : 'Logout from Other Devices'}</Button>
        </div>
      </div>
    </section>
  )
}

export default ManagerSettingsPage
