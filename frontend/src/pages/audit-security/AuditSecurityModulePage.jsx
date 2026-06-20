import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../components/ui/PageHeader'
import DataTable from '../../components/ui/DataTable'
import SearchBar from '../../components/ui/SearchBar'
import FilterDropdown from '../../components/ui/FilterDropdown'
import Button from '../../components/ui/Button'
import { readJsonStorage, writeJsonStorage } from '../../utils/browserStorage'

const logCategories = [
  'Login Logs',
  'User Activity Logs',
  'Company Activity Logs',
  'Admin Activity Logs',
  'API Logs',
  'Security Logs',
  'Configuration Changes',
  'Permission Changes',
  'Billing Logs',
  'IP Tracking',
  'Device Logs',
  'Export Logs'
]

const settingsGroups = [
  {
    title: 'Password Policies',
    description: 'Set password strength and expiry requirements.',
    key: 'Password Policies'
  },
  {
    title: 'Two-Factor Authentication',
    description: 'Control 2FA enforcement and trusted device policy.',
    key: 'Two-Factor Authentication'
  },
  {
    title: 'SSO Settings',
    description: 'Configure single sign-on provider metadata and callback URL.',
    key: 'SSO Settings'
  },
  {
    title: 'OAuth Settings',
    description: 'Manage OAuth client and token lifecycle preferences.',
    key: 'OAuth Settings'
  },
  {
    title: 'IP Whitelisting',
    description: 'Allow or restrict access by IP range.',
    key: 'IP Whitelisting'
  },
  {
    title: 'Session Timeout',
    description: 'Define idle and absolute session expiry behavior.',
    key: 'Session Timeout'
  },
  {
    title: 'Captcha Settings',
    description: 'Reduce bot traffic by enabling challenge verification.',
    key: 'Captcha Settings'
  },
  {
    title: 'Token Expiry Settings',
    description: 'Tune access and refresh token validity.',
    key: 'Token Expiry Settings'
  },
  {
    title: 'Threat Monitoring',
    description: 'Set thresholds for brute force and lockout alerts.',
    key: 'Threat Monitoring'
  }
]

const normalizeLabel = (value = '') => value.toLowerCase().replace(/[^a-z0-9]/g, '')
const AUDIT_STORAGE_KEY = 'hrms_frontend_audit_security_v1'

const initialLogs = [
  { id: 'log-1', dateTime: '2026-05-31T14:20:00.000Z', category: 'Security Logs', actorName: 'Super Admin', module: 'Audit & Security', action: 'POLICY_UPDATE', description: 'Updated session timeout from 20 to 30 minutes', ipAddress: '122.161.44.10', device: 'Chrome / Windows' },
  { id: 'log-2', dateTime: '2026-05-31T13:52:00.000Z', category: 'Login Logs', actorName: 'Platform Owner', module: 'Authentication', action: 'LOGIN_SUCCESS', description: 'Signed in with 2FA', ipAddress: '49.36.10.44', device: 'Edge / Windows' },
  { id: 'log-3', dateTime: '2026-05-31T11:05:00.000Z', category: 'IP Tracking', actorName: 'Risk Engine', module: 'Network Guard', action: 'BLOCKED_IP', description: 'Blocked repeated failed attempts from suspicious IP', ipAddress: '180.21.50.99', device: 'Server Event' }
]

const initialSettings = {
  'Password Policies': {
    minLength: 10,
    requireUppercase: true,
    requireNumeric: true,
    requireSymbol: true,
    expiryDays: 90
  },
  'Two-Factor Authentication': {
    mode: 'optional',
    backupCodes: true,
    trustedDeviceDays: 15
  },
  'SSO Settings': {
    enabled: false,
    provider: 'Azure AD',
    entityId: 'hrms-super-admin',
    callbackUrl: 'https://hrms.example.com/auth/sso/callback'
  },
  'OAuth Settings': {
    enabled: true,
    clientId: 'hrms-client-web',
    tokenTTLMinutes: 60,
    refreshTokenDays: 30
  },
  'IP Whitelisting': {
    enabled: true,
    ranges: '122.161.44.0/24\n49.36.10.0/24',
    enforceForAdmins: true
  },
  'Session Timeout': {
    idleTimeoutMinutes: 30,
    absoluteTimeoutHours: 10,
    forceLogoutOnPasswordChange: true
  },
  'Captcha Settings': {
    enabled: true,
    provider: 'reCAPTCHA v3',
    threshold: 0.5
  },
  'Token Expiry Settings': {
    accessTokenMinutes: 30,
    refreshTokenDays: 14,
    rotateOnUse: true
  },
  'Threat Monitoring': {
    bruteForceLimit: 5,
    lockoutMinutes: 30,
    notifyOnCritical: true
  }
}

function Field({ label, children }) {
  return (
    <label className="form-input-wrap" style={{ minWidth: 220 }}>
      <span>{label}</span>
      {children}
    </label>
  )
}

function AuditSecurityModulePage({ page }) {
  const [logs, setLogs] = useState(() => {
    const saved = readJsonStorage(AUDIT_STORAGE_KEY, null)
    return saved?.logs?.length ? saved.logs : initialLogs
  })
  const [search, setSearch] = useState('')
  const [logCategoryFilter, setLogCategoryFilter] = useState('all')
  const [toast, setToast] = useState({ type: '', message: '' })
  const [settingsByGroup, setSettingsByGroup] = useState(() => {
    const saved = readJsonStorage(AUDIT_STORAGE_KEY, null)
    return saved?.settingsByGroup ? saved.settingsByGroup : initialSettings
  })

  useEffect(() => {
    writeJsonStorage(AUDIT_STORAGE_KEY, { logs, settingsByGroup })
  }, [logs, settingsByGroup])

  const activeSection = useMemo(() => {
    const pageKey = normalizeLabel(page)
    return settingsGroups.find((item) => normalizeLabel(item.key) === pageKey) || settingsGroups[0]
  }, [page])

  useEffect(() => {
    if (!page) return
    const matched = settingsGroups.find((item) => normalizeLabel(item.key) === normalizeLabel(page))
    if (!matched) return
    const timer = setTimeout(() => {
      document.getElementById(`audit-${normalizeLabel(matched.key)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
    return () => clearTimeout(timer)
  }, [page])

  const visibleLogRows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return logs
      .filter((row) => (logCategoryFilter === 'all' ? true : row.category === logCategoryFilter))
      .filter((row) => {
        if (!term) return true
        return [row.actorName, row.action, row.description, row.module, row.ipAddress].join(' ').toLowerCase().includes(term)
      })
      .map((x) => ({ ...x, dateTime: new Date(x.dateTime).toLocaleString() }))
  }, [logs, logCategoryFilter, search])

  const logCols = [
    { key: 'dateTime', label: 'Date/Time' },
    { key: 'category', label: 'Category' },
    { key: 'actorName', label: 'Actor' },
    { key: 'module', label: 'Module' },
    { key: 'action', label: 'Action' },
    { key: 'description', label: 'Description' },
    { key: 'ipAddress', label: 'IP' },
    { key: 'device', label: 'Device' }
  ]

  const setGroupField = (group, key, value) => {
    setSettingsByGroup((prev) => ({ ...prev, [group]: { ...prev[group], [key]: value } }))
  }

  const saveGroup = (groupName) => {
    setToast({ type: 'success', message: `${groupName} settings saved (frontend only)` })
    setTimeout(() => setToast({ type: '', message: '' }), 1800)
  }

  const saveAll = () => {
    setToast({ type: 'success', message: 'All audit settings saved (frontend only)' })
    setTimeout(() => setToast({ type: '', message: '' }), 1800)
  }

  const addAuditEntry = () => {
    const selectedCategory = logCategoryFilter === 'all' ? 'Security Logs' : logCategoryFilter
    setLogs((prev) => [{
      id: `log-${Date.now()}`,
      dateTime: new Date().toISOString(),
      category: selectedCategory,
      actorName: 'Super Admin',
      module: 'Audit & Security',
      action: 'MANUAL_ENTRY',
      description: `Manual audit entry added in ${selectedCategory}`,
      ipAddress: '127.0.0.1',
      device: 'Frontend Session'
    }, ...prev])
    setToast({ type: 'success', message: 'Audit log entry added (frontend only)' })
    setTimeout(() => setToast({ type: '', message: '' }), 1800)
  }

  const auditSummary = [
    { label: 'Log Categories', value: logCategories.length },
    { label: 'Settings Sections', value: settingsGroups.length },
    { label: 'Active Section', value: activeSection?.title || 'Password Policies' }
  ]

  const renderSettingsFields = (groupName) => {
    const currentSettings = settingsByGroup[groupName] || {}

    switch (groupName) {
      case 'Password Policies':
        return (
          <div className="filters-row">
            <Field label="Minimum Length">
              <input className="form-input" type="number" value={currentSettings.minLength} onChange={(e) => setGroupField(groupName, 'minLength', Number(e.target.value))} />
            </Field>
            <Field label="Expiry (Days)">
              <input className="form-input" type="number" value={currentSettings.expiryDays} onChange={(e) => setGroupField(groupName, 'expiryDays', Number(e.target.value))} />
            </Field>
          </div>
        )
      case 'Two-Factor Authentication':
        return (
          <div className="filters-row">
            <Field label="Mode">
              <select className="form-input" value={currentSettings.mode} onChange={(e) => setGroupField(groupName, 'mode', e.target.value)}>
                <option value="disabled">Disabled</option>
                <option value="optional">Optional</option>
                <option value="mandatory">Mandatory</option>
              </select>
            </Field>
            <Field label="Trusted Device Days">
              <input className="form-input" type="number" value={currentSettings.trustedDeviceDays} onChange={(e) => setGroupField(groupName, 'trustedDeviceDays', Number(e.target.value))} />
            </Field>
          </div>
        )
      case 'SSO Settings':
        return (
          <div className="filters-row">
            <Field label="Provider">
              <input className="form-input" value={currentSettings.provider} onChange={(e) => setGroupField(groupName, 'provider', e.target.value)} />
            </Field>
            <Field label="Entity ID">
              <input className="form-input" value={currentSettings.entityId} onChange={(e) => setGroupField(groupName, 'entityId', e.target.value)} />
            </Field>
            <Field label="Callback URL">
              <input className="form-input" value={currentSettings.callbackUrl} onChange={(e) => setGroupField(groupName, 'callbackUrl', e.target.value)} />
            </Field>
          </div>
        )
      case 'OAuth Settings':
        return (
          <div className="filters-row">
            <Field label="Client ID">
              <input className="form-input" value={currentSettings.clientId} onChange={(e) => setGroupField(groupName, 'clientId', e.target.value)} />
            </Field>
            <Field label="Access Token TTL (min)">
              <input className="form-input" type="number" value={currentSettings.tokenTTLMinutes} onChange={(e) => setGroupField(groupName, 'tokenTTLMinutes', Number(e.target.value))} />
            </Field>
            <Field label="Refresh Token (days)">
              <input className="form-input" type="number" value={currentSettings.refreshTokenDays} onChange={(e) => setGroupField(groupName, 'refreshTokenDays', Number(e.target.value))} />
            </Field>
          </div>
        )
      case 'IP Whitelisting':
        return (
          <div>
            <Field label="Allowed Ranges (one per line)">
              <textarea className="form-input" rows={5} value={currentSettings.ranges} onChange={(e) => setGroupField(groupName, 'ranges', e.target.value)} />
            </Field>
          </div>
        )
      case 'Session Timeout':
        return (
          <div className="filters-row">
            <Field label="Idle Timeout (min)">
              <input className="form-input" type="number" value={currentSettings.idleTimeoutMinutes} onChange={(e) => setGroupField(groupName, 'idleTimeoutMinutes', Number(e.target.value))} />
            </Field>
            <Field label="Absolute Timeout (hours)">
              <input className="form-input" type="number" value={currentSettings.absoluteTimeoutHours} onChange={(e) => setGroupField(groupName, 'absoluteTimeoutHours', Number(e.target.value))} />
            </Field>
          </div>
        )
      case 'Captcha Settings':
        return (
          <div className="filters-row">
            <Field label="Provider">
              <input className="form-input" value={currentSettings.provider} onChange={(e) => setGroupField(groupName, 'provider', e.target.value)} />
            </Field>
            <Field label="Threshold">
              <input className="form-input" type="number" step="0.1" value={currentSettings.threshold} onChange={(e) => setGroupField(groupName, 'threshold', Number(e.target.value))} />
            </Field>
          </div>
        )
      case 'Token Expiry Settings':
        return (
          <div className="filters-row">
            <Field label="Access Token (min)">
              <input className="form-input" type="number" value={currentSettings.accessTokenMinutes} onChange={(e) => setGroupField(groupName, 'accessTokenMinutes', Number(e.target.value))} />
            </Field>
            <Field label="Refresh Token (days)">
              <input className="form-input" type="number" value={currentSettings.refreshTokenDays} onChange={(e) => setGroupField(groupName, 'refreshTokenDays', Number(e.target.value))} />
            </Field>
          </div>
        )
      case 'Threat Monitoring':
        return (
          <div className="filters-row">
            <Field label="Brute Force Limit">
              <input className="form-input" type="number" value={currentSettings.bruteForceLimit} onChange={(e) => setGroupField(groupName, 'bruteForceLimit', Number(e.target.value))} />
            </Field>
            <Field label="Lockout (min)">
              <input className="form-input" type="number" value={currentSettings.lockoutMinutes} onChange={(e) => setGroupField(groupName, 'lockoutMinutes', Number(e.target.value))} />
            </Field>
          </div>
        )
      default:
        return null
    }
  }

  return (
    <section className="section-layout audit-security-page">
      <PageHeader
        title="Audit & Security"
        description="Stacked controls for logs, policies, and security governance on a single page."
        breadcrumb={['Super Admin', 'Audit & Security']}
        primaryActionLabel="Save All"
        onPrimaryAction={saveAll}
      />

      {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

      <div className="panel audit-security-hero-panel">
        <div>
          <h3>Single-page security workspace</h3>
          <p style={{ color: 'var(--muted)', margin: '8px 0 0' }}>
            Logs and policy sections are arranged vertically so you can scan, edit, and save without switching tabs.
          </p>
        </div>
        <div className="audit-security-summary">
          {auditSummary.map((item) => (
            <div key={item.label} className="audit-security-summary-item">
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      </div>

      <section id="audit-logs-section" className="panel audit-security-section-card">
        <div className="panel-head audit-security-section-head">
          <div>
            <h3>Audit Logs</h3>
            <p>Search, filter, and export recent audit events from the frontend dataset.</p>
          </div>
          <div className="actions-row">
            <Button variant="ghost" onClick={addAuditEntry}>Add Audit Entry</Button>
            <Button onClick={() => setToast({ type: 'success', message: `Exported ${visibleLogRows.length} logs (frontend)` })}>Export Logs</Button>
          </div>
        </div>

        <div className="filters-row audit-security-filters">
          <div className="search-wrap">
            <label>Search Logs</label>
            <SearchBar value={search} onChange={setSearch} placeholder="Search action/description/actor" />
          </div>
          <FilterDropdown
            label="Log Category"
            value={logCategoryFilter}
            onChange={setLogCategoryFilter}
            options={[{ value: 'all', label: 'All Logs' }, ...logCategories.map((name) => ({ value: name, label: name }))]}
          />
        </div>

        <DataTable columns={logCols} rows={visibleLogRows} showActions={false} emptyTitle="No logs found" />
      </section>

      <div className="audit-security-stack">
        {settingsGroups.map((section) => (
          <article key={section.key} id={`audit-${normalizeLabel(section.key)}`} className="panel audit-security-section-card">
            <div className="panel-head audit-security-section-head">
              <div>
                <h3>{section.title}</h3>
                <p>{section.description}</p>
              </div>
              <Button variant="ghost" onClick={() => saveGroup(section.key)}>Save Section</Button>
            </div>
            {renderSettingsFields(section.key)}
          </article>
        ))}
      </div>
    </section>
  )
}

export default AuditSecurityModulePage
