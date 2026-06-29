import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../components/ui/PageHeader'
import DataTable from '../../components/ui/DataTable'
import SearchBar from '../../components/ui/SearchBar'
import FilterDropdown from '../../components/ui/FilterDropdown'
import Button from '../../components/ui/Button'
import {
  exportAuditLogs,
  listAuditLogs,
  listSecuritySettings,
  saveSecuritySetting,
  seedAuditLog
} from '../../api/auditSecurityApi'

const defaultLogCategories = [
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
  'Export Logs',
  'Database Security'
]

const defaultSettingsGroups = [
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
  },
  {
    title: 'Database Security',
    description: 'Track database connection visibility, backups, and Atlas audit posture.',
    key: 'Database Security'
  }
]

const normalizeLabel = (value = '') => value.toLowerCase().replace(/[^a-z0-9]/g, '')

const initialSettings = {
  'Password Policies': {
    minLength: 10,
    requireUppercase: true,
    requireNumeric: true,
    requireSymbol: true,
    expiryDays: 90,
    preventPasswordReuse: 5
  },
  'Two-Factor Authentication': {
    mode: 'optional',
    backupCodes: true,
    trustedDeviceDays: 15,
    requireForSuperAdmins: true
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
  },
  'Database Security': {
    connectionHealthCheckEnabled: true,
    showConnectionStatusToSuperAdmin: true,
    atlasAuditExpected: false,
    restrictDatabaseUserPrivileges: true,
    backupVerificationRequired: true,
    lastBackupAt: '',
    notes: 'Use least-privilege Atlas DB users and IP access list entries for production.'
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

function CheckField({ label, checked, onChange }) {
  return (
    <label className="form-input-wrap" style={{ minWidth: 220 }}>
      <span>{label}</span>
      <input type="checkbox" checked={Boolean(checked)} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}

function AuditSecurityModulePage({ page }) {
  const [logs, setLogs] = useState([])
  const [search, setSearch] = useState('')
  const [logCategoryFilter, setLogCategoryFilter] = useState('all')
  const [toast, setToast] = useState({ type: '', message: '' })
  const [settingsByGroup, setSettingsByGroup] = useState(initialSettings)
  const [settingsGroups, setSettingsGroups] = useState(defaultSettingsGroups)
  const [logCategories, setLogCategories] = useState(defaultLogCategories)
  const [databaseStatus, setDatabaseStatus] = useState(null)
  const [loading, setLoading] = useState(false)
  const [savingGroup, setSavingGroup] = useState('')

  const activeSection = useMemo(() => {
    const pageKey = normalizeLabel(page)
    return settingsGroups.find((item) => normalizeLabel(item.key) === pageKey) || settingsGroups[0]
  }, [page, settingsGroups])

  useEffect(() => {
    if (!page) return
    const matched = settingsGroups.find((item) => normalizeLabel(item.key) === normalizeLabel(page))
    if (!matched) return
    const timer = setTimeout(() => {
      document.getElementById(`audit-${normalizeLabel(matched.key)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
    return () => clearTimeout(timer)
  }, [page, settingsGroups])

  const loadLogs = async () => {
    const response = await listAuditLogs({ page: 1, limit: 100 })
    setLogs(response?.items || [])
  }

  const loadWorkspace = async () => {
    setLoading(true)
    try {
      const [settingsResponse, logsResponse] = await Promise.all([
        listSecuritySettings(),
        listAuditLogs({ page: 1, limit: 100 })
      ])
      const settingsData = settingsResponse?.data || {}
      setSettingsByGroup(settingsData.settingsByGroup || initialSettings)
      setSettingsGroups(settingsData.groups?.length ? settingsData.groups : defaultSettingsGroups)
      setLogCategories(settingsData.logCategories?.length ? settingsData.logCategories : defaultLogCategories)
      setDatabaseStatus(settingsData.database || null)
      setLogs(logsResponse?.items || [])
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to load audit security settings' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadWorkspace()
  }, [])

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

  const saveGroup = async (groupName) => {
    setSavingGroup(groupName)
    try {
      const response = await saveSecuritySetting({ groupName, value: settingsByGroup[groupName] || {} })
      const settingsData = response?.data || {}
      setSettingsByGroup(settingsData.settingsByGroup || settingsByGroup)
      setDatabaseStatus(settingsData.database || databaseStatus)
      await loadLogs()
      setToast({ type: 'success', message: response?.message || `${groupName} settings saved` })
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || `Failed to save ${groupName}` })
    } finally {
      setSavingGroup('')
      setTimeout(() => setToast({ type: '', message: '' }), 2200)
    }
  }

  const saveAll = async () => {
    setSavingGroup('all')
    try {
      const response = await saveSecuritySetting({ settingsByGroup })
      const settingsData = response?.data || {}
      setSettingsByGroup(settingsData.settingsByGroup || settingsByGroup)
      setDatabaseStatus(settingsData.database || databaseStatus)
      await loadLogs()
      setToast({ type: 'success', message: response?.message || 'All audit settings saved' })
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to save audit settings' })
    } finally {
      setSavingGroup('')
      setTimeout(() => setToast({ type: '', message: '' }), 2200)
    }
  }

  const addAuditEntry = async () => {
    const selectedCategory = logCategoryFilter === 'all' ? 'Security Logs' : logCategoryFilter
    try {
      const response = await seedAuditLog({
        category: selectedCategory,
        module: 'Audit & Security',
        action: 'MANUAL_ENTRY',
        description: `Manual audit entry added in ${selectedCategory}.`,
        severity: 'low'
      })
      if (response?.data) setLogs((prev) => [response.data, ...prev])
      setToast({ type: 'success', message: response?.message || 'Audit log entry added' })
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to add audit log entry' })
    } finally {
      setTimeout(() => setToast({ type: '', message: '' }), 2200)
    }
  }

  const handleExportLogs = async () => {
    try {
      const response = await exportAuditLogs(logCategoryFilter)
      await loadLogs()
      setToast({ type: 'success', message: `Exported ${response?.items?.length || 0} logs` })
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to export logs' })
    } finally {
      setTimeout(() => setToast({ type: '', message: '' }), 2200)
    }
  }

  const auditSummary = [
    { label: 'Log Records', value: logs.length },
    { label: 'Settings Sections', value: settingsGroups.length },
    { label: 'Database', value: databaseStatus?.status || 'checking' }
  ]

  const renderSettingsFields = (groupName) => {
    const currentSettings = settingsByGroup[groupName] || {}

    switch (groupName) {
      case 'Password Policies':
        return (
          <>
          <div className="filters-row">
            <Field label="Minimum Length">
              <input className="form-input" type="number" value={currentSettings.minLength ?? ''} onChange={(e) => setGroupField(groupName, 'minLength', Number(e.target.value))} />
            </Field>
            <Field label="Expiry (Days)">
              <input className="form-input" type="number" value={currentSettings.expiryDays ?? ''} onChange={(e) => setGroupField(groupName, 'expiryDays', Number(e.target.value))} />
            </Field>
            <Field label="Prevent Reuse Count">
              <input className="form-input" type="number" value={currentSettings.preventPasswordReuse ?? ''} onChange={(e) => setGroupField(groupName, 'preventPasswordReuse', Number(e.target.value))} />
            </Field>
          </div>
          <div className="filters-row">
            <CheckField label="Require Uppercase" checked={currentSettings.requireUppercase} onChange={(value) => setGroupField(groupName, 'requireUppercase', value)} />
            <CheckField label="Require Number" checked={currentSettings.requireNumeric} onChange={(value) => setGroupField(groupName, 'requireNumeric', value)} />
            <CheckField label="Require Symbol" checked={currentSettings.requireSymbol} onChange={(value) => setGroupField(groupName, 'requireSymbol', value)} />
          </div>
          </>
        )
      case 'Two-Factor Authentication':
        return (
          <>
          <div className="filters-row">
            <Field label="Mode">
              <select className="form-input" value={currentSettings.mode || 'optional'} onChange={(e) => setGroupField(groupName, 'mode', e.target.value)}>
                <option value="disabled">Disabled</option>
                <option value="optional">Optional</option>
                <option value="mandatory">Mandatory</option>
              </select>
            </Field>
            <Field label="Trusted Device Days">
              <input className="form-input" type="number" value={currentSettings.trustedDeviceDays ?? ''} onChange={(e) => setGroupField(groupName, 'trustedDeviceDays', Number(e.target.value))} />
            </Field>
          </div>
          <div className="filters-row">
            <CheckField label="Backup Codes" checked={currentSettings.backupCodes} onChange={(value) => setGroupField(groupName, 'backupCodes', value)} />
            <CheckField label="Require for Super Admins" checked={currentSettings.requireForSuperAdmins} onChange={(value) => setGroupField(groupName, 'requireForSuperAdmins', value)} />
          </div>
          </>
        )
      case 'SSO Settings':
        return (
          <>
          <div className="filters-row">
            <Field label="Provider">
              <input className="form-input" value={currentSettings.provider || ''} onChange={(e) => setGroupField(groupName, 'provider', e.target.value)} />
            </Field>
            <Field label="Entity ID">
              <input className="form-input" value={currentSettings.entityId || ''} onChange={(e) => setGroupField(groupName, 'entityId', e.target.value)} />
            </Field>
            <Field label="Callback URL">
              <input className="form-input" value={currentSettings.callbackUrl || ''} onChange={(e) => setGroupField(groupName, 'callbackUrl', e.target.value)} />
            </Field>
          </div>
          <div className="filters-row">
            <CheckField label="Enable SSO" checked={currentSettings.enabled} onChange={(value) => setGroupField(groupName, 'enabled', value)} />
          </div>
          </>
        )
      case 'OAuth Settings':
        return (
          <>
          <div className="filters-row">
            <Field label="Client ID">
              <input className="form-input" value={currentSettings.clientId || ''} onChange={(e) => setGroupField(groupName, 'clientId', e.target.value)} />
            </Field>
            <Field label="Access Token TTL (min)">
              <input className="form-input" type="number" value={currentSettings.tokenTTLMinutes ?? ''} onChange={(e) => setGroupField(groupName, 'tokenTTLMinutes', Number(e.target.value))} />
            </Field>
            <Field label="Refresh Token (days)">
              <input className="form-input" type="number" value={currentSettings.refreshTokenDays ?? ''} onChange={(e) => setGroupField(groupName, 'refreshTokenDays', Number(e.target.value))} />
            </Field>
          </div>
          <div className="filters-row">
            <CheckField label="Enable OAuth" checked={currentSettings.enabled} onChange={(value) => setGroupField(groupName, 'enabled', value)} />
            <CheckField label="Rotate Refresh Tokens" checked={currentSettings.rotateOnUse} onChange={(value) => setGroupField(groupName, 'rotateOnUse', value)} />
          </div>
          </>
        )
      case 'IP Whitelisting':
        return (
          <div>
            <div className="filters-row">
              <CheckField label="Enable IP Whitelist" checked={currentSettings.enabled} onChange={(value) => setGroupField(groupName, 'enabled', value)} />
              <CheckField label="Enforce for Admins" checked={currentSettings.enforceForAdmins} onChange={(value) => setGroupField(groupName, 'enforceForAdmins', value)} />
            </div>
            <Field label="Allowed Ranges (one per line)">
              <textarea className="form-input" rows={5} value={currentSettings.ranges || ''} onChange={(e) => setGroupField(groupName, 'ranges', e.target.value)} />
            </Field>
          </div>
        )
      case 'Session Timeout':
        return (
          <>
          <div className="filters-row">
            <Field label="Idle Timeout (min)">
              <input className="form-input" type="number" value={currentSettings.idleTimeoutMinutes ?? ''} onChange={(e) => setGroupField(groupName, 'idleTimeoutMinutes', Number(e.target.value))} />
            </Field>
            <Field label="Absolute Timeout (hours)">
              <input className="form-input" type="number" value={currentSettings.absoluteTimeoutHours ?? ''} onChange={(e) => setGroupField(groupName, 'absoluteTimeoutHours', Number(e.target.value))} />
            </Field>
          </div>
          <div className="filters-row">
            <CheckField label="Force Logout on Password Change" checked={currentSettings.forceLogoutOnPasswordChange} onChange={(value) => setGroupField(groupName, 'forceLogoutOnPasswordChange', value)} />
          </div>
          </>
        )
      case 'Captcha Settings':
        return (
          <>
          <div className="filters-row">
            <Field label="Provider">
              <input className="form-input" value={currentSettings.provider || ''} onChange={(e) => setGroupField(groupName, 'provider', e.target.value)} />
            </Field>
            <Field label="Threshold">
              <input className="form-input" type="number" step="0.1" value={currentSettings.threshold ?? ''} onChange={(e) => setGroupField(groupName, 'threshold', Number(e.target.value))} />
            </Field>
          </div>
          <div className="filters-row">
            <CheckField label="Enable Captcha" checked={currentSettings.enabled} onChange={(value) => setGroupField(groupName, 'enabled', value)} />
          </div>
          </>
        )
      case 'Token Expiry Settings':
        return (
          <>
          <div className="filters-row">
            <Field label="Access Token (min)">
              <input className="form-input" type="number" value={currentSettings.accessTokenMinutes ?? ''} onChange={(e) => setGroupField(groupName, 'accessTokenMinutes', Number(e.target.value))} />
            </Field>
            <Field label="Refresh Token (days)">
              <input className="form-input" type="number" value={currentSettings.refreshTokenDays ?? ''} onChange={(e) => setGroupField(groupName, 'refreshTokenDays', Number(e.target.value))} />
            </Field>
          </div>
          <div className="filters-row">
            <CheckField label="Rotate Tokens on Use" checked={currentSettings.rotateOnUse} onChange={(value) => setGroupField(groupName, 'rotateOnUse', value)} />
          </div>
          </>
        )
      case 'Threat Monitoring':
        return (
          <>
          <div className="filters-row">
            <Field label="Brute Force Limit">
              <input className="form-input" type="number" value={currentSettings.bruteForceLimit ?? ''} onChange={(e) => setGroupField(groupName, 'bruteForceLimit', Number(e.target.value))} />
            </Field>
            <Field label="Lockout (min)">
              <input className="form-input" type="number" value={currentSettings.lockoutMinutes ?? ''} onChange={(e) => setGroupField(groupName, 'lockoutMinutes', Number(e.target.value))} />
            </Field>
          </div>
          <div className="filters-row">
            <CheckField label="Notify on Critical" checked={currentSettings.notifyOnCritical} onChange={(value) => setGroupField(groupName, 'notifyOnCritical', value)} />
          </div>
          </>
        )
      case 'Database Security':
        return (
          <>
          <div className="filters-row">
            <CheckField label="Connection Health Check" checked={currentSettings.connectionHealthCheckEnabled} onChange={(value) => setGroupField(groupName, 'connectionHealthCheckEnabled', value)} />
            <CheckField label="Show DB Status" checked={currentSettings.showConnectionStatusToSuperAdmin} onChange={(value) => setGroupField(groupName, 'showConnectionStatusToSuperAdmin', value)} />
            <CheckField label="Atlas Audit Expected" checked={currentSettings.atlasAuditExpected} onChange={(value) => setGroupField(groupName, 'atlasAuditExpected', value)} />
          </div>
          <div className="filters-row">
            <CheckField label="Restrict DB User Privileges" checked={currentSettings.restrictDatabaseUserPrivileges} onChange={(value) => setGroupField(groupName, 'restrictDatabaseUserPrivileges', value)} />
            <CheckField label="Require Backup Verification" checked={currentSettings.backupVerificationRequired} onChange={(value) => setGroupField(groupName, 'backupVerificationRequired', value)} />
            <Field label="Last Backup At">
              <input className="form-input" type="datetime-local" value={currentSettings.lastBackupAt || ''} onChange={(e) => setGroupField(groupName, 'lastBackupAt', e.target.value)} />
            </Field>
          </div>
          <Field label="Security Notes">
            <textarea className="form-input" rows={4} value={currentSettings.notes || ''} onChange={(e) => setGroupField(groupName, 'notes', e.target.value)} />
          </Field>
          </>
        )
      default:
        return null
    }
  }

  return (
    <section className="section-layout audit-security-page">
      <PageHeader
        title="Audit & Security"
        description="Manage persisted security policies, audit logs, and database connection visibility."
        breadcrumb={['Super Admin', 'Audit & Security']}
        primaryActionLabel={savingGroup === 'all' ? 'Saving...' : 'Save All'}
        onPrimaryAction={saveAll}
      />

      {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

      <div className="panel audit-security-hero-panel">
        <div>
          <h3>Security control workspace</h3>
          <p style={{ color: 'var(--muted)', margin: '8px 0 0' }}>
            Settings are loaded from MongoDB and every save writes an audit record.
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

      <section className="panel audit-security-section-card">
        <div className="panel-head audit-security-section-head">
          <div>
            <h3>Database Connection</h3>
            <p>Connection metadata is masked and safe to display for super admin monitoring.</p>
          </div>
          <Button variant="ghost" onClick={loadWorkspace} disabled={loading}>{loading ? 'Refreshing...' : 'Refresh'}</Button>
        </div>
        <div className="audit-security-summary">
          <div className="audit-security-summary-item">
            <span>Status</span>
            <strong>{databaseStatus?.status || 'unknown'}</strong>
          </div>
          <div className="audit-security-summary-item">
            <span>Database</span>
            <strong>{databaseStatus?.databaseName || '-'}</strong>
          </div>
          <div className="audit-security-summary-item">
            <span>Host</span>
            <strong>{databaseStatus?.host || '-'}</strong>
          </div>
          <div className="audit-security-summary-item">
            <span>Checked</span>
            <strong>{databaseStatus?.lastCheckedAt ? new Date(databaseStatus.lastCheckedAt).toLocaleString() : '-'}</strong>
          </div>
        </div>
      </section>

      <section id="audit-logs-section" className="panel audit-security-section-card">
        <div className="panel-head audit-security-section-head">
          <div>
            <h3>Audit Logs</h3>
            <p>Search, filter, and export recent persisted audit events.</p>
          </div>
          <div className="actions-row">
            <Button variant="ghost" onClick={addAuditEntry}>Add Audit Entry</Button>
            <Button onClick={handleExportLogs}>Export Logs</Button>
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

        <DataTable columns={logCols} rows={visibleLogRows} loading={loading} showActions={false} emptyTitle="No logs found" />
      </section>

      <div className="audit-security-stack">
        {settingsGroups.map((section) => (
          <article key={section.key} id={`audit-${normalizeLabel(section.key)}`} className="panel audit-security-section-card">
            <div className="panel-head audit-security-section-head">
              <div>
                <h3>{section.title}</h3>
                <p>{section.description}</p>
              </div>
              <Button variant="ghost" onClick={() => saveGroup(section.key)} disabled={Boolean(savingGroup)}>
                {savingGroup === section.key ? 'Saving...' : 'Save Section'}
              </Button>
            </div>
            {renderSettingsFields(section.key)}
          </article>
        ))}
      </div>
    </section>
  )
}

export default AuditSecurityModulePage
