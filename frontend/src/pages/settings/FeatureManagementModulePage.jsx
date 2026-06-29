import { useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import FilterDropdown from '../../components/ui/FilterDropdown'
import EmptyState from '../../components/ui/EmptyState'
import StatCard from '../../components/ui/StatCard'
import FormInput from '../../components/ui/FormInput'
import {
  getFeatureFlags,
  getRoleModuleAccess,
  getUsageLimits,
  updateFeatureFlags,
  updateRoleModuleAccess,
  updateUsageLimits
} from '../../api/featureManagementApi'
import { fetchCompanies } from '../../api/companyManagementApi'
import { companyAdminNavItems } from '../../data/companyAdminData'
import { hrNavItems } from '../../data/hrPortalData'
import { managerNavItems } from '../../data/managerPortalData'
import { employeeNavItems } from '../../data/employeePortalData'

const featureModuleRoot = '/super-admin/feature-management'
const featureWorkspaceGroups = [
  {
    title: 'Controls',
    path: `${featureModuleRoot}/module-enable-disable`,
    items: [
      { label: 'Feature Management', path: featureModuleRoot },
      { label: 'Module Enable/Disable', path: `${featureModuleRoot}/module-enable-disable` },
      { label: 'Feature Flags', path: `${featureModuleRoot}/feature-flags` },
      { label: 'Beta Features', path: `${featureModuleRoot}/beta-features` }
    ]
  },
  {
    title: 'Access',
    path: `${featureModuleRoot}/tenant-wise-features`,
    items: [
      { label: 'Tenant-wise Features', path: `${featureModuleRoot}/tenant-wise-features` },
      { label: 'Plan-wise Features', path: `${featureModuleRoot}/plan-wise-features` },
      { label: 'API Feature Access', path: `${featureModuleRoot}/api-feature-access` },
      { label: 'Custom Feature Access', path: `${featureModuleRoot}/custom-feature-access` },
      { label: 'AI Feature Access', path: `${featureModuleRoot}/ai-feature-access` },
      { label: 'Branding Access', path: `${featureModuleRoot}/branding-access` }
    ]
  },
  {
    title: 'Limits & Channels',
    path: `${featureModuleRoot}/usage-limits`,
    items: [
      { label: 'Usage Limits', path: `${featureModuleRoot}/usage-limits` },
      { label: 'Mobile App Access', path: `${featureModuleRoot}/mobile-app-access` },
      { label: 'White Label Control', path: `${featureModuleRoot}/white-label-control` },
      { label: 'Premium Feature Lock', path: `${featureModuleRoot}/premium-feature-lock` }
    ]
  }
]

const hiddenWorkspaceGroups = new Set(['Access'])
const hiddenWorkspaceItems = new Set([
  'Feature Flags',
  'Beta Features',
  'Mobile App Access',
  'White Label Control',
  'Premium Feature Lock'
])
const moduleRoleOptions = [
  { value: '', label: 'Select Role' },
  { value: 'company_admin', label: 'Company Admin' },
  { value: 'hr', label: 'HR' },
  { value: 'manager', label: 'Manager' },
  { value: 'employee', label: 'Employee' }
]
const featureKeyByModuleLabel = {
  Dashboard: 'dashboard',
  Profile: 'company_profile',
  'Company Settings': 'company_settings',
  'HR Settings': 'company_settings',
  Settings: 'company_settings',
  'HR Management': 'hr_management',
  'Manager Management': 'manager_management',
  'Employee Management': 'employee_management',
  'Department Management': 'department_management',
  Department: 'department_management',
  Attendance: 'attendance',
  'Leave Management': 'leave_management',
  Leave: 'leave_management',
  Payroll: 'payroll',
  'Salary Slip': 'payslips',
  Policy: 'policy_management',
  Notifications: 'notifications',
  Performance: 'performance',
  'Performance Review': 'performance_reviews',
  Reports: 'basic_reports',
  Report: 'basic_reports',
  Recruitment: 'recruitment',
  Feedback: 'feedback',
  'Complaint Box': 'complaint_box',
  Grievance: 'grievance',
  'Help & Support': 'helpdesk_support'
}
const slugifyModuleKey = (value = '') => String(value || '').trim().toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
const toRoleModuleItem = (item) => ({
  key: featureKeyByModuleLabel[item.label] || item.key || slugifyModuleKey(item.label),
  label: item.label
})
const moduleItemsByRole = {
  company_admin: companyAdminNavItems.map(toRoleModuleItem),
  hr: hrNavItems.map(toRoleModuleItem),
  manager: managerNavItems.map(toRoleModuleItem),
  employee: employeeNavItems.map(toRoleModuleItem)
}
const defaultUsageLimits = {
  maxEmployees: 500,
  maxHrUsers: 25,
  maxManagerUsers: 75,
  maxStorageGb: 250,
  monthlyPayrollRuns: 4,
  apiRequestsPerDay: 50000,
  monthlyReportExports: 2000,
  maxActiveDevices: 800
}
const usageLimitLabels = {
  maxEmployees: 'Max Employees',
  maxHrUsers: 'Max HR Users',
  maxManagerUsers: 'Max Manager Users',
  maxStorageGb: 'Max Storage (GB)',
  monthlyPayrollRuns: 'Monthly Payroll Runs',
  apiRequestsPerDay: 'API Requests / Day',
  monthlyReportExports: 'Monthly Report Exports',
  maxActiveDevices: 'Max Active Devices'
}

function FeatureManagementModulePage() {
  const { pathname } = useLocation()
  const [flags, setFlags] = useState({})
  const [baselineFlags, setBaselineFlags] = useState({})
  const [featureCatalog, setFeatureCatalog] = useState([])
  const [filter, setFilter] = useState('all')
  const [companies, setCompanies] = useState([])
  const [selectedCompanyId, setSelectedCompanyId] = useState('')
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState({ type: '', message: '' })
  const [selectedRole, setSelectedRole] = useState('')
  const [roleModuleFlags, setRoleModuleFlags] = useState({})
  const [roleModuleBaseline, setRoleModuleBaseline] = useState({})
  const [usageLimits, setUsageLimits] = useState(defaultUsageLimits)
  const [usageLimitBaseline, setUsageLimitBaseline] = useState(defaultUsageLimits)
  const visibleWorkspaceGroups = useMemo(
    () => featureWorkspaceGroups.filter((group) => !hiddenWorkspaceGroups.has(group.title)),
    []
  )
  const flatWorkspaceItems = useMemo(
    () => visibleWorkspaceGroups
      .flatMap((group) => group.items)
      .filter((item) => !hiddenWorkspaceItems.has(item.label)),
    [visibleWorkspaceGroups]
  )
  const showModuleEnableDisableContent = pathname === `${featureModuleRoot}/module-enable-disable`
  const showUsageLimitsMinimalContent = pathname === `${featureModuleRoot}/usage-limits`
  const showMinimalTabContent = false
  const featureCatalogByKey = useMemo(
    () => featureCatalog.reduce((acc, feature) => {
      acc[feature.key] = feature
      return acc
    }, {}),
    [featureCatalog]
  )
  const isCompanyFeatureAvailable = (key) => {
    const feature = featureCatalogByKey[key]
    if (!feature || !flags[key]) return false
    return !feature.parent || Boolean(flags[feature.parent])
  }

  const loadCompanies = async () => {
    try {
      const response = await fetchCompanies({ page: 1, limit: 500, search: '', status: 'all', plan: 'all' })
      setCompanies(response?.items || [])
    } catch (_error) {
      setCompanies([])
    }
  }

  const load = async (companyId = selectedCompanyId) => {
    setLoading(true)
    try {
      const res = await getFeatureFlags(companyId)
      const values = res?.data?.value && typeof res.data.value === 'object' ? res.data.value : {}
      const catalog = Array.isArray(res?.data?.catalog) ? res.data.catalog : []
      const next = catalog.reduce((acc, feature) => {
        acc[feature.key] = Boolean(values[feature.key])
        return acc
      }, {})
      setFeatureCatalog(catalog)
      setFlags(next)
      setBaselineFlags(next)
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to load feature flags' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadCompanies() }, [])
  useEffect(() => {
    if (!selectedCompanyId) {
      setFlags({})
      setBaselineFlags({})
      setFeatureCatalog([])
      return
    }
    load(selectedCompanyId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCompanyId])
  useEffect(() => {
    if (!showModuleEnableDisableContent) return
    if (!selectedCompanyId || !selectedRole) {
      setRoleModuleFlags({})
      setRoleModuleBaseline({})
      return
    }

    let cancelled = false
    const roleModules = moduleItemsByRole[selectedRole] || []
    const defaults = roleModules.reduce((acc, moduleItem) => {
      acc[moduleItem.key] = true
      return acc
    }, {})

    const loadRoleModuleAccess = async () => {
      try {
        const res = await getRoleModuleAccess(selectedCompanyId, selectedRole)
        if (cancelled) return
        const saved = res?.data?.value && typeof res.data.value === 'object' ? res.data.value : {}
        const next = { ...defaults, ...saved }
        setRoleModuleFlags(next)
        setRoleModuleBaseline(next)
      } catch (error) {
        if (cancelled) return
        setRoleModuleFlags(defaults)
        setRoleModuleBaseline(defaults)
        setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to load role module access' })
      }
    }

    loadRoleModuleAccess()
    return () => {
      cancelled = true
    }
  }, [selectedCompanyId, selectedRole, showModuleEnableDisableContent])
  useEffect(() => {
    if (!showUsageLimitsMinimalContent) return
    if (!selectedCompanyId) {
      setUsageLimits(defaultUsageLimits)
      setUsageLimitBaseline(defaultUsageLimits)
      return
    }

    let cancelled = false
    const loadUsageLimits = async () => {
      try {
        const res = await getUsageLimits(selectedCompanyId)
        if (cancelled) return
        const saved = res?.data?.value && typeof res.data.value === 'object' ? res.data.value : {}
        const next = { ...defaultUsageLimits, ...saved }
        setUsageLimits(next)
        setUsageLimitBaseline(next)
      } catch (error) {
        if (cancelled) return
        setUsageLimits(defaultUsageLimits)
        setUsageLimitBaseline(defaultUsageLimits)
        setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to load usage limits' })
      }
    }

    loadUsageLimits()
    return () => {
      cancelled = true
    }
  }, [selectedCompanyId, showUsageLimitsMinimalContent])

  const rows = useMemo(() => {
    const allRows = featureCatalog.map((feature) => ({
      key: feature.key,
      label: feature.label,
      category: feature.category || 'General',
      type: feature.type === 'module' ? 'Module' : 'Feature',
      parentKey: feature.parent || '',
      parentLabel: feature.parent ? featureCatalogByKey[feature.parent]?.label || feature.parent : '-',
      status: flags[feature.key] ? (feature.parent && !flags[feature.parent] ? 'Parent Off' : 'Enabled') : 'Disabled',
      active: Boolean(flags[feature.key]) && (!feature.parent || Boolean(flags[feature.parent]))
    }))
    const byStatus = filter === 'enabled'
      ? allRows.filter((item) => item.active)
      : filter === 'disabled'
        ? allRows.filter((item) => !item.active)
        : allRows
    return byStatus
  }, [featureCatalog, featureCatalogByKey, flags, filter])

  const totalFeatures = featureCatalog.length
  const moduleCount = featureCatalog.filter((feature) => feature.type === 'module').length
  const childFeatureCount = totalFeatures - moduleCount
  const enabledCount = featureCatalog.filter((feature) => isCompanyFeatureAvailable(feature.key)).length
  const disabledCount = totalFeatures - enabledCount
  const hasPendingChanges = useMemo(
    () => featureCatalog.some((feature) => Boolean(flags[feature.key]) !== Boolean(baselineFlags[feature.key])),
    [featureCatalog, flags, baselineFlags]
  )

  const save = async () => {
    if (!selectedCompanyId) {
      setToast({ type: 'error', message: 'Please select a company first' })
      return
    }
    setLoading(true)
    try {
      await updateFeatureFlags(flags, selectedCompanyId)
      setBaselineFlags(flags)
      setToast({ type: 'success', message: 'Feature settings saved successfully' })
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to save feature settings' })
    } finally {
      setLoading(false)
    }
  }

  const setAllFlags = (nextValue) => {
    const updated = featureCatalog.reduce((acc, feature) => {
      acc[feature.key] = nextValue
      return acc
    }, {})
    setFlags(updated)
  }
  const roleModuleRows = useMemo(() => {
    const roleModules = moduleItemsByRole[selectedRole] || []
    return roleModules.map((moduleItem) => {
      const feature = featureCatalogByKey[moduleItem.key] || {}
      const featureEnabled = isCompanyFeatureAvailable(moduleItem.key)
      const enabled = featureEnabled && Boolean(roleModuleFlags[moduleItem.key])
      return {
        key: moduleItem.key,
        name: moduleItem.label,
        type: feature.type === 'feature' ? 'Feature' : 'Module',
        parentLabel: feature.parent ? featureCatalogByKey[feature.parent]?.label || feature.parent : '-',
        featureEnabled,
        enabled
      }
    })
  }, [selectedRole, roleModuleFlags, flags, featureCatalogByKey])
  const roleModulesChanged = useMemo(
    () => Object.keys(roleModuleFlags).some((name) => Boolean(roleModuleFlags[name]) !== Boolean(roleModuleBaseline[name])),
    [roleModuleFlags, roleModuleBaseline]
  )
  const setAllRoleModules = (nextValue) => {
    setRoleModuleFlags((prev) => Object.keys(prev).reduce((acc, name) => {
      acc[name] = nextValue && isCompanyFeatureAvailable(name)
      return acc
    }, {}))
  }
  const saveRoleModuleAccess = async () => {
    if (!selectedCompanyId) {
      setToast({ type: 'error', message: 'Please select a company first' })
      return
    }
    if (!selectedRole) {
      setToast({ type: 'error', message: 'Please select a role first' })
      return
    }
    try {
      await updateRoleModuleAccess(selectedCompanyId, selectedRole, roleModuleFlags)
      setRoleModuleBaseline(roleModuleFlags)
      setToast({ type: 'success', message: 'Role module access saved successfully' })
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to save role module access' })
    }
  }
  const usageLimitErrors = useMemo(
    () => Object.entries(usageLimits).reduce((acc, [key, value]) => {
      if (!Number.isFinite(Number(value)) || Number(value) < 0) acc[key] = 'Must be 0 or greater'
      return acc
    }, {}),
    [usageLimits]
  )
  const hasUsageLimitErrors = Object.keys(usageLimitErrors).length > 0
  const usageLimitsChanged = useMemo(
    () => Object.keys(defaultUsageLimits).some((key) => Number(usageLimits[key]) !== Number(usageLimitBaseline[key])),
    [usageLimits, usageLimitBaseline]
  )
  const usageLimitChangedCount = useMemo(
    () => Object.keys(defaultUsageLimits).filter((key) => Number(usageLimits[key]) !== Number(usageLimitBaseline[key])).length,
    [usageLimits, usageLimitBaseline]
  )
  const validationIssueCount = Object.keys(usageLimitErrors).length
  const selectedCompanyName = useMemo(() => {
    if (!selectedCompanyId) return 'No Company Selected'
    const found = companies.find((company) => (company._id || company.id) === selectedCompanyId)
    return found?.companyName || 'Selected Company'
  }, [selectedCompanyId, companies])
  const onUsageLimitChange = (key, value) => {
    const normalized = value === '' ? '' : Number(value)
    setUsageLimits((prev) => ({ ...prev, [key]: normalized }))
  }
  const resetUsageLimits = () => setUsageLimits(usageLimitBaseline)
  const restoreDefaultUsageLimits = () => setUsageLimits(defaultUsageLimits)
  const saveUsageLimits = async () => {
    if (!selectedCompanyId) {
      setToast({ type: 'error', message: 'Please select a company first' })
      return
    }
    if (hasUsageLimitErrors) {
      setToast({ type: 'error', message: 'Please fix invalid usage limit values' })
      return
    }
    const payload = Object.keys(defaultUsageLimits).reduce((acc, key) => {
      acc[key] = Number(usageLimits[key] || 0)
      return acc
    }, {})
    try {
      await updateUsageLimits(selectedCompanyId, payload)
      setUsageLimits(payload)
      setUsageLimitBaseline(payload)
      setToast({ type: 'success', message: 'Usage limits saved successfully' })
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to save usage limits' })
    }
  }

  return (
    <section className="section-layout feature-management-page">
      <PageHeader
        title="Feature Management"
        description="Manage platform feature toggles from persisted backend settings."
        breadcrumb={['Super Admin', 'Feature Management', 'Workspace']}
        primaryActionLabel="Refresh"
        onPrimaryAction={() => load(selectedCompanyId)}
      />
      <div className="workspace-subnav feature-workspace-subnav" aria-label="Feature module navigation">
        {flatWorkspaceItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === featureModuleRoot}
              className={({ isActive }) => `workspace-nav-chip ${isActive ? 'active' : ''}`}
              data-group="all-modules"
            >
              {item.label}
            </NavLink>
          ))}
      </div>

      {showModuleEnableDisableContent ? (
        <>
          {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

          <div className="panel filters-panel">
            <div className="filters-row">
              <FilterDropdown
                label="Company"
                value={selectedCompanyId}
                onChange={(companyId) => {
                  setSelectedCompanyId(companyId)
                  setSelectedRole('')
                }}
                options={[{ value: '', label: 'Select Company' }, ...companies.map((company) => ({ value: company._id || company.id, label: company.companyName }))]}
              />
              <FilterDropdown
                label="Role"
                value={selectedRole}
                onChange={setSelectedRole}
                options={moduleRoleOptions}
              />
              <div className="actions-row">
                <Button variant="ghost" onClick={() => setAllRoleModules(true)} disabled={!selectedCompanyId || !selectedRole || !roleModuleRows.length}>Enable All</Button>
                <Button variant="ghost" onClick={() => setAllRoleModules(false)} disabled={!selectedCompanyId || !selectedRole || !roleModuleRows.length}>Disable All</Button>
                <Button variant="ghost" onClick={() => setRoleModuleFlags(roleModuleBaseline)} disabled={!roleModulesChanged}>Reset</Button>
                <Button onClick={saveRoleModuleAccess} disabled={!roleModulesChanged}>Save Changes</Button>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head"><h3>Role Module Access</h3></div>
            {!selectedCompanyId ? (
              <EmptyState title="Select company first" description="Choose a company to configure role module access." />
            ) : !selectedRole ? (
              <EmptyState title="Select role first" description="Choose role to view modules for enable/disable." />
            ) : roleModuleRows.length === 0 ? (
              <EmptyState title="No modules found" description="No modules are configured for this role." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Module</th>
                      <th>Type</th>
                      <th>Parent</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roleModuleRows.map((row) => (
                      <tr key={row.key}>
                        <td>{row.name}</td>
                        <td>{row.type}</td>
                        <td>{row.parentLabel}</td>
                        <td>
                          <span className={`badge ${row.featureEnabled && row.enabled ? 'badge-success' : 'badge-neutral'}`}>
                            {!row.featureEnabled ? 'Unavailable' : row.enabled ? 'Enabled' : 'Disabled'}
                          </span>
                        </td>
                        <td>
                          <Button
                            variant={row.enabled ? 'danger' : 'ghost'}
                            disabled={!row.featureEnabled}
                            onClick={() => setRoleModuleFlags((prev) => ({ ...prev, [row.key]: !prev[row.key] }))}
                          >
                            {row.enabled ? 'Disable' : 'Enable'}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : showUsageLimitsMinimalContent ? (
        <>
          {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

          <div className="panel filters-panel">
            <div className="filters-row feature-controls-grid">
              <FilterDropdown
                label="Company"
                value={selectedCompanyId}
                onChange={setSelectedCompanyId}
                options={[{ value: '', label: 'Select Company' }, ...companies.map((company) => ({ value: company._id || company.id, label: company.companyName }))]}
              />
              <div className="actions-row">
                <Button variant="ghost" onClick={restoreDefaultUsageLimits} disabled={!selectedCompanyId}>Restore Defaults</Button>
                <Button variant="ghost" onClick={resetUsageLimits} disabled={!usageLimitsChanged}>Reset</Button>
                <Button onClick={saveUsageLimits} disabled={!selectedCompanyId || !usageLimitsChanged || hasUsageLimitErrors}>Save Changes</Button>
              </div>
            </div>
          </div>

          <div className="stats-grid premium-stats-grid">
            <StatCard
              title="Selected Company"
              value={selectedCompanyId ? selectedCompanyName : 'Not Selected'}
              trend={selectedCompanyId ? 'Limits are being edited for this company' : 'Please select a company first'}
              trendTone={selectedCompanyId ? 'info' : 'warning'}
            />
            <StatCard
              title="Changed Fields"
              value={String(usageLimitChangedCount)}
              trend={usageLimitChangedCount ? 'Unsaved limit fields changed' : 'No pending changes'}
              trendTone={usageLimitChangedCount ? 'warning' : 'success'}
            />
            <StatCard
              title="Validation Issues"
              value={String(validationIssueCount)}
              trend={validationIssueCount ? 'Fix invalid fields before saving' : 'All fields are valid'}
              trendTone={validationIssueCount ? 'warning' : 'success'}
            />
          </div>

          <div className="panel">
            <div className="panel-head"><h3>Usage Limit Configuration</h3></div>
            {!selectedCompanyId ? (
              <EmptyState title="Select company first" description="Choose a company to configure usage limits." />
            ) : (
              <div className="form-grid">
                {Object.keys(defaultUsageLimits).map((key) => (
                  <FormInput
                    key={key}
                    label={usageLimitLabels[key]}
                    type="number"
                    value={String(usageLimits[key] ?? '')}
                    onChange={(event) => onUsageLimitChange(key, event.target.value)}
                    hint={usageLimitErrors[key] || ''}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      ) : showMinimalTabContent ? (
        <div className="panel">
          <EmptyState
            title="Clean tab view enabled"
            description="Unnecessary page content is hidden for this tab."
          />
        </div>
      ) : (
        <>
          {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

          <div className="stats-grid premium-stats-grid">
            <StatCard title="Total Items" value={String(totalFeatures)} trend={`${moduleCount} modules / ${childFeatureCount} features`} trendTone="info" />
            <StatCard title="Enabled" value={String(enabledCount)} trend="Currently active" trendTone="success" />
            <StatCard title="Disabled" value={String(disabledCount)} trend="Needs review" trendTone={disabledCount ? 'warning' : 'info'} />
            <StatCard title="Pending Changes" value={hasPendingChanges ? 'Yes' : 'No'} trend={hasPendingChanges ? 'Unsaved edits present' : 'All changes saved'} trendTone={hasPendingChanges ? 'warning' : 'success'} />
          </div>

          <div className="panel filters-panel">
            <div className="filters-row">
              <FilterDropdown
                label="Company"
                value={selectedCompanyId}
                onChange={setSelectedCompanyId}
                options={[{ value: '', label: 'Select Company' }, ...companies.map((company) => ({ value: company._id || company.id, label: company.companyName }))]}
              />
              <FilterDropdown
                label="Filter"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'All Items' },
                  { value: 'enabled', label: 'Enabled' },
                  { value: 'disabled', label: 'Disabled' }
                ]}
              />
            </div>
            <div className="actions-row feature-actions-row">
              <Button variant="ghost" onClick={() => setAllFlags(true)} disabled={loading}>Enable All</Button>
              <Button variant="ghost" onClick={() => setAllFlags(false)} disabled={loading}>Disable All</Button>
              <Button variant="ghost" onClick={() => setFlags(baselineFlags)} disabled={loading || !hasPendingChanges}>Reset</Button>
              <Button onClick={save} disabled={loading || !hasPendingChanges || !selectedCompanyId}>{loading ? 'Saving...' : 'Save Changes'}</Button>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head"><h3>Feature Flags</h3></div>
            {!selectedCompanyId ? (
              <EmptyState title="Select a company first" description="Choose a company to enable/disable its features." />
            ) : rows.length === 0 ? (
              <EmptyState title="No features found" description="Adjust filter to view all feature toggles." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Type</th>
                      <th>Parent Module</th>
                      <th>Category</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.key}>
                        <td>{row.label}</td>
                        <td>{row.type}</td>
                        <td>{row.parentLabel}</td>
                        <td>{row.category}</td>
                        <td>
                          <span className={`badge ${row.active ? 'badge-success' : 'badge-neutral'}`}>
                            {row.status}
                          </span>
                        </td>
                        <td>
                          <Button
                            variant={flags[row.key] ? 'danger' : 'ghost'}
                            onClick={() => setFlags((prev) => ({ ...prev, [row.key]: !prev[row.key] }))}
                          >
                            {flags[row.key] ? 'Disable' : 'Enable'}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}

export default FeatureManagementModulePage
