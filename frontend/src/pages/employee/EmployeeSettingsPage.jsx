import { useEffect, useState } from 'react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import LoadingSkeleton from '../../components/ui/LoadingSkeleton'
import EmptyState from '../../components/ui/EmptyState'
import { Bell, LockKeyhole, MonitorSmartphone, RefreshCw, ShieldCheck } from 'lucide-react'
import {
  changeEmployeeSettingsPassword,
  getEmployeeSettings,
  logoutEmployeeOtherDevices,
  updateEmployeeSettings
} from '../../api/employeeSettingsApi'

function EmployeeSettingsPage() {
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [data, setData] = useState(null)

  const [notifications, setNotifications] = useState({ attendance: true, leave: true, payroll: true, task: true })
  const [initialNotifications, setInitialNotifications] = useState({ attendance: true, leave: true, payroll: true, task: true })
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })

  const showMessage = (setter, message) => {
    setter(message)
    setTimeout(() => setter(''), 2500)
  }

  const applyState = (payload) => {
    const next = payload?.data || null
    setData(next)
    const prefs = next?.notificationPreferences || { attendance: true, leave: true, payroll: true, task: true }
    setNotifications(prefs)
    setInitialNotifications(prefs)
  }

  const hasNotificationChanges = JSON.stringify(notifications) !== JSON.stringify(initialNotifications)
  const notificationItems = [
    { key: 'attendance', label: 'Attendance Alerts', hint: 'Late marks, check-ins, and attendance changes.', icon: Bell },
    { key: 'leave', label: 'Leave Updates', hint: 'Leave approvals, rejections, and balance changes.', icon: ShieldCheck },
    { key: 'payroll', label: 'Payroll Alerts', hint: 'Salary slip and payout related updates.', icon: MonitorSmartphone },
    { key: 'task', label: 'Task Updates', hint: 'Assignments, reminders, and status changes.', icon: LockKeyhole }
  ]

  const loadSettings = async () => {
    setLoading(true)
    setError('')
    try {
      const payload = await getEmployeeSettings()
      applyState(payload)
    } catch (err) {
      setData(null)
      setError(err?.response?.data?.message || err?.message || 'Failed to load settings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const saveSettings = async () => {
    setSubmitting(true)
    setError('')
    try {
      const payload = await updateEmployeeSettings({ notificationPreferences: notifications })
      applyState(payload)
      showMessage(setSuccess, payload?.message || '')
    } catch (err) {
      showMessage(setError, err?.response?.data?.message || 'Failed to update settings')
    } finally {
      setSubmitting(false)
    }
  }

  const onChangePassword = async () => {
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      return showMessage(setError, 'All password fields are required')
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      return showMessage(setError, 'New password and confirm password do not match')
    }
    if (passwordForm.currentPassword === passwordForm.newPassword) {
      return showMessage(setError, 'New password must be different from current password')
    }

    setSubmitting(true)
    setError('')
    try {
      const payload = await changeEmployeeSettingsPassword(passwordForm)
      showMessage(setSuccess, payload?.message || '')
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } catch (err) {
      showMessage(setError, err?.response?.data?.message || 'Failed to change password')
    } finally {
      setSubmitting(false)
    }
  }

  const onLogoutOtherDevices = async () => {
    setSubmitting(true)
    setError('')
    try {
      const payload = await logoutEmployeeOtherDevices()
      showMessage(setSuccess, payload?.message || '')
      await loadSettings()
    } catch (err) {
      showMessage(setError, err?.response?.data?.message || 'Failed to logout other devices')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="section-layout employee-settings-page">
      <PageHeader
        title="Employee Settings"
        description="Manage your notifications, security, and active devices from one place."
        breadcrumb={['Employee Portal', 'Settings']}
      />

      {success ? <div className="panel" style={{ borderColor: 'rgba(34,197,94,0.35)' }}>{success}</div> : null}
      {error ? <div className="panel error-banner">{error}</div> : null}

      <div className="panel employee-settings-hero">
        <div className="employee-settings-hero-copy">
          <span className="employee-settings-kicker">Security and preferences</span>
          <h3>Keep your workspace secure and in sync.</h3>
          <p>Update notification preferences, change your password, and review logged-in devices anytime.</p>
        </div>
        <div className="employee-settings-hero-actions">
          <div className="employee-settings-pill">
            <MonitorSmartphone size={14} />
            <span>{(data?.sessions || []).length} active sessions</span>
          </div>
          <Button variant="ghost" className="employee-settings-refresh-btn" onClick={loadSettings} disabled={submitting}>
            <RefreshCw size={14} />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? <div className="panel"><LoadingSkeleton rows={6} /></div> : null}
      {!loading && !data ? <div className="panel"><EmptyState title="No settings found" description="Unable to load your account settings." /></div> : null}

      {!loading && data ? (
        <>
          <div className="panel modal-form employee-settings-panel">
            <div className="panel-head employee-settings-panel-head">
              <div>
                <h3>Notification Preferences</h3>
                <div className="panel-subtext">Choose the updates you want to see in your workspace.</div>
              </div>
              <span className="employee-settings-count">{Object.values(notifications).filter(Boolean).length} enabled</span>
            </div>
            <div className="employee-settings-notification-grid">
              {notificationItems.map((item) => {
                const Icon = item.icon
                return (
                  <label key={item.key} className={`employee-settings-toggle ${notifications[item.key] ? 'is-active' : ''}`}>
                    <span className="employee-settings-toggle-icon">
                      <Icon size={16} />
                    </span>
                    <span className="employee-settings-toggle-copy">
                      <strong>{item.label}</strong>
                      <small>{item.hint}</small>
                    </span>
                    <span className="employee-settings-switch">
                      <input
                        type="checkbox"
                        checked={notifications[item.key]}
                        onChange={(e) => setNotifications((p) => ({ ...p, [item.key]: e.target.checked }))}
                      />
                    </span>
                  </label>
                )
              })}
            </div>
            <div className="actions-row employee-settings-actions">
              <Button className="employee-settings-primary-btn" onClick={saveSettings} disabled={submitting || !hasNotificationChanges}>{submitting ? 'Saving...' : 'Save Settings'}</Button>
            </div>
          </div>

          <div className="panel modal-form employee-settings-panel">
            <div className="panel-head employee-settings-panel-head">
              <div>
                <h3>Change Password</h3>
                <div className="panel-subtext">Use a strong password to protect your account.</div>
              </div>
              <span className="employee-settings-count employee-settings-count--secure">Protected</span>
            </div>
            <div className="employee-settings-password-grid">
              <label className="form-input-wrap"><span>Current Password</span><input className="form-input" type="password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))} /></label>
              <label className="form-input-wrap"><span>New Password</span><input className="form-input" type="password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))} /></label>
              <label className="form-input-wrap employee-settings-password-full"><span>Confirm Password</span><input className="form-input" type="password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))} /></label>
            </div>
            <div className="actions-row employee-settings-actions">
              <Button className="employee-settings-primary-btn" onClick={onChangePassword} disabled={submitting}>{submitting ? 'Updating...' : 'Update Password'}</Button>
            </div>
          </div>

          <div className="panel employee-settings-panel">
            <div className="panel-head employee-settings-panel-head">
              <div>
                <h3>Active Sessions / Devices</h3>
                <div className="panel-subtext">Review where your account is currently signed in.</div>
              </div>
              <span className="employee-settings-count">{(data.sessions || []).length} sessions</span>
            </div>
            {(data.sessions || []).length === 0 ? <EmptyState title="No active sessions" description="No active session records available." /> : (
              <div className="table-wrap employee-settings-table-wrap">
                <table>
                  <thead><tr><th>Device</th><th>IP Address</th><th>Logged In At</th><th>Current</th></tr></thead>
                  <tbody>
                    {(data.sessions || []).map((s) => (
                      <tr key={s.id}>
                        <td>{s.device || '-'}</td>
                        <td>{s.ipAddress || '-'}</td>
                        <td>{s.loggedInAt ? String(s.loggedInAt).slice(0, 19).replace('T', ' ') : '-'}</td>
                        <td>{s.isCurrent ? 'Yes' : 'No'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="actions-row employee-settings-actions">
              <Button variant="ghost" className="employee-settings-ghost-btn" onClick={onLogoutOtherDevices} disabled={submitting}>Logout Other Devices</Button>
            </div>
          </div>
        </>
      ) : null}
    </section>
  )
}

export default EmployeeSettingsPage
