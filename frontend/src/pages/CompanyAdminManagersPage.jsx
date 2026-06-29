import { useEffect, useMemo, useState } from 'react'
import { BadgeCheck, RefreshCw, UserCheck, UserX, Users } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import SearchBar from '../components/ui/SearchBar'
import FilterDropdown from '../components/ui/FilterDropdown'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import FormInput from '../components/ui/FormInput'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import {
  assignManagerEmployees as assignManagerEmployeesApi,
  createManager as createManagerApi,
  deleteManager as deleteManagerApi,
  getEmployees as getEmployeesApi,
  getManagers as getManagersApi,
  updateManager as updateManagerApi,
  updateManagerStatus as updateManagerStatusApi
} from '../api/adminManagerApi'
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const FORM_DRAFT_KEY = 'company_admin_manager_form_draft_v1'
const STORAGE_KEY = 'company_admin_managers_v2'

const DEPARTMENTS = [
  { id: 'eng', name: 'Engineering' },
  { id: 'product', name: 'Product' },
  { id: 'sales', name: 'Sales' },
  { id: 'hr', name: 'HR' },
  { id: 'finance', name: 'Finance' }
]

const EMPLOYEES = [
  { id: 'emp-101', name: 'Arjun Mehta', email: 'arjun.mehta@acme.com', departmentId: 'eng', status: 'active' },
  { id: 'emp-102', name: 'Kritika Jain', email: 'kritika.jain@acme.com', departmentId: 'eng', status: 'active' },
  { id: 'emp-103', name: 'Naman Verma', email: 'naman.verma@acme.com', departmentId: 'product', status: 'active' },
  { id: 'emp-104', name: 'Tanya Kapoor', email: 'tanya.kapoor@acme.com', departmentId: 'sales', status: 'active' },
  { id: 'emp-105', name: 'Rohit Das', email: 'rohit.das@acme.com', departmentId: 'finance', status: 'active' },
  { id: 'emp-106', name: 'Sneha Pillai', email: 'sneha.pillai@acme.com', departmentId: 'hr', status: 'active' },
  { id: 'emp-107', name: 'Dev Joshi', email: 'dev.joshi@acme.com', departmentId: 'sales', status: 'inactive' }
]

const seedManagers = [
  {
    id: 'mgr-201',
    name: 'Anita Sharma',
    email: 'anita.sharma@acme.com',
    loginEmail: 'anita.manager@acme.com',
    phone: '+91-9876543201',
    employeeCode: 'MGR-001',
    designation: 'Engineering Manager',
    departmentId: 'eng',
    status: 'active',
    password: 'Manager@123',
    assignedEmployeeIds: ['emp-101', 'emp-102'],
    createdAt: '2026-05-28T10:25:00.000Z',
    updatedAt: '2026-06-01T08:10:00.000Z'
  },
  {
    id: 'mgr-202',
    name: 'Ritesh Nair',
    email: 'ritesh.nair@acme.com',
    loginEmail: 'ritesh.manager@acme.com',
    phone: '+91-9876543202',
    employeeCode: 'MGR-002',
    designation: 'Sales Manager',
    departmentId: 'sales',
    status: 'active',
    password: 'Manager@123',
    assignedEmployeeIds: ['emp-104', 'emp-107'],
    createdAt: '2026-05-25T14:30:00.000Z',
    updatedAt: '2026-06-01T07:50:00.000Z'
  },
  {
    id: 'mgr-203',
    name: 'Pooja Iyer',
    email: 'pooja.iyer@acme.com',
    loginEmail: 'pooja.manager@acme.com',
    phone: '+91-9876543203',
    employeeCode: 'MGR-003',
    designation: 'Product Manager',
    departmentId: 'product',
    status: 'inactive',
    password: 'Manager@123',
    assignedEmployeeIds: ['emp-103'],
    createdAt: '2026-05-21T11:40:00.000Z',
    updatedAt: '2026-05-31T15:05:00.000Z'
  }
]

const initialForm = {
  name: '',
  email: '',
  loginEmail: '',
  password: '',
  confirmPassword: '',
  phone: '',
  employeeCode: '',
  designation: '',
  departmentId: '',
  salaryAmount: '',
  salaryCurrency: 'INR',
  salaryFrequency: 'monthly',
  salaryEffectiveFrom: '',
  status: 'active'
}

const normalizeManagerRow = (item = {}) => {
  const email = String(item.email || item.loginEmail || '').trim().toLowerCase()
  const name = String(item.name || item.managerName || '').trim()
  const id = String(item.id || item._id || item.employeeCode || item.loginEmail || email || name || '').trim()

  return {
    ...item,
    id,
    _id: String(item._id || id),
    userId: String(item.userId || '').trim(),
    companyId: String(item.companyId || '').trim(),
    companyName: String(item.companyName || '').trim(),
    name,
    email,
    loginEmail: String(item.loginEmail || item.email || '').trim().toLowerCase(),
    phone: String(item.phone || '').trim(),
    employeeCode: String(item.employeeCode || item.managerCode || '').trim().toUpperCase(),
    designation: String(item.designation || '').trim(),
    departmentId: String(item.departmentId || item.department || '').trim(),
    departmentName: String(item.departmentName || item.department || '').trim(),
    status: String(item.status || 'active').trim().toLowerCase(),
    joiningDate: String(item.joiningDate || '').slice(0, 10),
    salaryAmount: String(item.salaryAmount || item.monthlySalary || '').trim(),
    monthlySalary: String(item.monthlySalary || item.salaryAmount || '').trim(),
    salaryCurrency: String(item.salaryCurrency || 'INR').trim().toUpperCase(),
    salaryFrequency: String(item.salaryFrequency || 'monthly').trim().toLowerCase(),
    salaryEffectiveFrom: String(item.salaryEffectiveFrom || '').slice(0, 10),
    assignedEmployeeIds: Array.isArray(item.assignedEmployeeIds) ? item.assignedEmployeeIds.map((value) => String(value).trim()).filter(Boolean) : [],
    createdAt: item.createdAt || null,
    updatedAt: item.updatedAt || null
  }
}

const readManagerCache = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return []
    const parsed = JSON.parse(saved)
    if (!Array.isArray(parsed)) return []
    return parsed.map((item) => normalizeManagerRow(item)).filter((item) => item.id && item.name)
  } catch (_error) {
    return []
  }
}

const mergeManagers = (primary = [], secondary = []) => {
  const merged = new Map()
  for (const item of [...primary, ...secondary]) {
    const row = normalizeManagerRow(item)
    const key = String(row.id || row.employeeCode || row.loginEmail || row.email).trim().toUpperCase()
    if (!key) continue
    merged.set(key, row)
  }
  return [...merged.values()]
}

const getDraftKey = (selectedId) => (selectedId ? `edit:${selectedId}` : 'add')

const sanitizeDraftForm = (value = {}) => ({
  ...initialForm,
  ...value
})

const readFormDraft = (draftKey) => {
  try {
    const stored = JSON.parse(localStorage.getItem(FORM_DRAFT_KEY) || '{}')
    if (stored?.draftKey !== draftKey) return null
    return sanitizeDraftForm(stored.form)
  } catch (_error) {
    return null
  }
}

const writeFormDraft = (draftKey, form) => {
  try {
    localStorage.setItem(FORM_DRAFT_KEY, JSON.stringify({
      draftKey,
      form: sanitizeDraftForm(form),
      savedAt: new Date().toISOString()
    }))
  } catch (_error) {
    // Ignore storage failures so the manager form still works in restricted browsers.
  }
}

const clearFormDraft = () => {
  try {
    localStorage.removeItem(FORM_DRAFT_KEY)
  } catch (_error) {
    // Ignore storage cleanup failures.
  }
}

const formatDateTime = (value) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function CompanyAdminManagersPage({ title = 'Managers', breadcrumb = ['Company Admin', 'Managers'] }) {
  const [rows, setRows] = useState([])
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)

  const [searchDraft, setSearchDraft] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [toast, setToast] = useState(null)

  const [formOpen, setFormOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [teamOpen, setTeamOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [editConfirmOpen, setEditConfirmOpen] = useState(false)

  const [selected, setSelected] = useState(null)
  const [pendingEditRow, setPendingEditRow] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [formErrors, setFormErrors] = useState({})
  const [assignedEmployeeIds, setAssignedEmployeeIds] = useState([])

  useEffect(() => {
    let cancelled = false

    const departmentNameMap = Object.fromEntries(DEPARTMENTS.map((dept) => [dept.id, dept.name]))

    const buildManagerPayload = (source = {}) => ({
      name: String(source.name || '').trim(),
      email: String(source.email || source.loginEmail || '').trim().toLowerCase(),
      loginEmail: String(source.loginEmail || source.email || '').trim().toLowerCase(),
      phone: String(source.phone || '').trim(),
      employeeCode: String(source.employeeCode || source.managerCode || '').trim().toUpperCase(),
      designation: String(source.designation || '').trim(),
      departmentId: String(source.departmentId || source.department || '').trim(),
      departmentName: String(source.departmentName || departmentNameMap[String(source.departmentId || source.department || '').trim()] || '').trim(),
      status: String(source.status || 'active').trim().toLowerCase(),
      joiningDate: String(source.joiningDate || '').trim(),
      salaryAmount: Number(source.salaryAmount || source.monthlySalary || 0),
      monthlySalary: Number(source.salaryAmount || source.monthlySalary || 0),
      salaryCurrency: String(source.salaryCurrency || 'INR').trim().toUpperCase(),
      salaryFrequency: String(source.salaryFrequency || 'monthly').trim().toLowerCase(),
      salaryEffectiveFrom: String(source.salaryEffectiveFrom || '').trim(),
      assignedEmployeeIds: Array.isArray(source.assignedEmployeeIds) ? source.assignedEmployeeIds : [],
      source: 'company-admin-cache'
    })

    const seedBackendFromCache = async (serverRows = [], cachedRows = []) => {
      const serverKeys = new Set(
        serverRows
          .map((item) => String(item.id || item._id || item.employeeCode || item.loginEmail || item.email || '').trim().toUpperCase())
          .filter(Boolean)
      )
      const missing = cachedRows.filter((item) => {
        const key = String(item.id || item._id || item.employeeCode || item.loginEmail || item.email || '').trim().toUpperCase()
        return key && !serverKeys.has(key)
      })

      if (missing.length === 0) return

      await Promise.all(missing.map((item) => createManagerApi(buildManagerPayload(item)).catch(() => null)))
    }

    const loadData = async () => {
      setLoading(true)
      try {
        const [managerRes, employeeRes, cachedRows] = await Promise.all([
          getManagersApi({ limit: 1000, status: 'all' }).catch(() => null),
          getEmployeesApi({ limit: 1000, status: 'all' }).catch(() => null),
          Promise.resolve(readManagerCache())
        ])
        if (cancelled) return
        const serverRows = Array.isArray(managerRes?.items) ? managerRes.items : Array.isArray(managerRes?.data) ? managerRes.data : []
        const serverEmployees = Array.isArray(employeeRes?.items) ? employeeRes.items : Array.isArray(employeeRes?.data) ? employeeRes.data : []
        const fallbackRows = serverRows.length > 0
          ? serverRows
          : (cachedRows.length > 0 ? cachedRows : seedManagers.map((item) => normalizeManagerRow(item)))
        const mergedRows = mergeManagers(serverRows, cachedRows)

        setRows(mergedRows.length > 0 ? mergedRows : fallbackRows)
        setEmployees(serverEmployees.length > 0 ? serverEmployees : EMPLOYEES)

        if (cachedRows.length > 0) {
          await seedBackendFromCache(serverRows, cachedRows)
        } else if (serverRows.length === 0) {
          await seedBackendFromCache([], seedManagers.map((item) => normalizeManagerRow(item)))
        }
      } catch (_err) {
        if (cancelled) return
        const cachedRows = readManagerCache()
        setRows(cachedRows.length > 0 ? cachedRows : seedManagers.map((item) => normalizeManagerRow(item)))
        setEmployees(EMPLOYEES)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadData()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (loading) return
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
  }, [rows, loading])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!formOpen) return
    writeFormDraft(getDraftKey(selected?.id), form)
  }, [form, formOpen, selected?.id])

  const departmentMap = useMemo(() => Object.fromEntries(DEPARTMENTS.map((dept) => [dept.id, dept.name])), [])

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const text = `${row.name} ${row.email} ${row.phone}`.toLowerCase()
      const searchOk = searchQuery.trim() ? text.includes(searchQuery.trim().toLowerCase()) : true
      const deptOk = departmentFilter === 'all' ? true : row.departmentId === departmentFilter
      const statusOk = statusFilter === 'all' ? true : row.status === statusFilter
      return searchOk && deptOk && statusOk
    })
  }, [rows, searchQuery, departmentFilter, statusFilter])

  const openAdd = () => {
    setSelected(null)
    setForm(readFormDraft('add') || initialForm)
    setFormErrors({})
    setFormOpen(true)
  }

  const openEdit = (row) => {
    setSelected(row)
    const draftKey = getDraftKey(row.id)
    const baseForm = {
      name: row.name,
      email: row.email,
      loginEmail: row.loginEmail || '',
      password: '',
      confirmPassword: '',
      phone: row.phone,
      employeeCode: row.employeeCode || '',
      designation: row.designation || '',
      departmentId: row.departmentId,
      salaryAmount: row.salaryAmount || row.monthlySalary || '',
      salaryCurrency: row.salaryCurrency || 'INR',
      salaryFrequency: row.salaryFrequency || 'monthly',
      salaryEffectiveFrom: row.salaryEffectiveFrom || '',
      status: row.status
    }
    setForm(readFormDraft(draftKey) || baseForm)
    setFormErrors({})
    setFormOpen(true)
  }

  const openAssign = (row) => {
    setSelected(row)
    setAssignedEmployeeIds(Array.isArray(row.assignedEmployeeIds) ? row.assignedEmployeeIds : [])
    setAssignOpen(true)
  }

  const openTeam = (row) => {
    setSelected(row)
    setTeamOpen(true)
  }

  const validateForm = () => {
    const next = {}

    if (!form.name.trim()) next.name = 'Name is required'
    if (!form.email.trim()) next.email = 'Email is required'
    else if (!EMAIL_REGEX.test(form.email.trim())) next.email = 'Enter a valid email'
    if (!form.loginEmail.trim()) next.loginEmail = 'Login email is required'
    else if (!EMAIL_REGEX.test(form.loginEmail.trim())) next.loginEmail = 'Enter a valid login email'

    if (!selected && !form.password.trim()) next.password = 'Password is required for new manager'
    if (form.password.trim() && form.password.trim().length < 8) next.password = 'Password must be at least 8 characters'
    if ((form.password || form.confirmPassword) && form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match'

    const duplicateEmail = rows.some((item) => item.email.toLowerCase() === form.email.trim().toLowerCase() && item.id !== selected?.id)
    if (duplicateEmail) next.email = 'This email is already assigned to another manager'
    const duplicateLoginEmail = rows.some((item) => (item.loginEmail || '').toLowerCase() === form.loginEmail.trim().toLowerCase() && item.id !== selected?.id)
    if (duplicateLoginEmail) next.loginEmail = 'This login email is already assigned'

    if (form.phone.trim()) {
      const duplicatePhone = rows.some((item) => item.phone === form.phone.trim() && item.id !== selected?.id)
      if (duplicatePhone) next.phone = 'This phone number is already assigned to another manager'
    }
    if (form.employeeCode.trim()) {
      const duplicateCode = rows.some((item) => (item.employeeCode || '').toLowerCase() === form.employeeCode.trim().toLowerCase() && item.id !== selected?.id)
      if (duplicateCode) next.employeeCode = 'This employee code is already assigned'
    }

    setFormErrors(next)
    return Object.keys(next).length === 0
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    if (!validateForm()) return

    const payload = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      loginEmail: form.loginEmail.trim().toLowerCase(),
      phone: form.phone.trim(),
      employeeCode: form.employeeCode.trim().toUpperCase(),
      designation: form.designation.trim(),
      departmentId: form.departmentId,
      departmentName: departmentMap[form.departmentId] || form.departmentId,
      salaryAmount: Number(form.salaryAmount || 0),
      monthlySalary: Number(form.salaryAmount || 0),
      salaryCurrency: form.salaryCurrency,
      salaryFrequency: form.salaryFrequency,
      salaryEffectiveFrom: form.salaryEffectiveFrom,
      status: form.status,
      ...(form.password.trim() ? { password: form.password.trim() } : {})
    }

    try {
      if (selected) {
        const response = await updateManagerApi(selected.id, payload)
        const updated = normalizeManagerRow(response?.data || response?.item || payload)
        setRows((prev) => prev.map((item) => (item.id === selected.id ? { ...item, ...updated } : item)))
        setToast({ type: 'success', message: response?.message || 'Manager updated successfully' })
      } else {
        const response = await createManagerApi(payload)
        const created = normalizeManagerRow(response?.data || response?.item || payload)
        setRows((prev) => [created, ...prev])
        setToast({ type: 'success', message: response?.message || `Manager created. Login with ${created?.loginEmail || payload.loginEmail}` })
      }

      setFormOpen(false)
      clearFormDraft()
      setSelected(null)
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || error?.message || 'Unable to save manager' })
    }
  }

  const onToggleStatus = async (row) => {
    const nextStatus = row.status === 'active' ? 'inactive' : 'active'
    try {
      const response = await updateManagerStatusApi(row.id, nextStatus)
      const updated = normalizeManagerRow(response?.data || response?.item || { ...row, status: nextStatus })
      setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, ...updated } : item)))
      setToast({ type: 'success', message: response?.message || `Manager ${nextStatus === 'active' ? 'activated' : 'deactivated'}` })
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || error?.message || 'Unable to update manager status' })
    }
  }

  const onDelete = async () => {
    if (!selected?.id) return
    try {
      const response = await deleteManagerApi(selected.id)
      setRows((prev) => prev.filter((item) => item.id !== selected.id))
      setConfirmOpen(false)
      setToast({ type: 'success', message: response?.message || 'Manager deleted successfully' })
      setSelected(null)
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || error?.message || 'Unable to delete manager' })
    }
  }

  const onAssignEmployees = async () => {
    if (!selected?.id) return
    try {
      const response = await assignManagerEmployeesApi(selected.id, assignedEmployeeIds)
      const updated = normalizeManagerRow(response?.data || response?.item || { ...selected, assignedEmployeeIds })
      setRows((prev) => prev.map((item) => (item.id === selected.id ? { ...item, ...updated } : item)))
      setAssignOpen(false)
      setToast({ type: 'success', message: response?.message || 'Team assignment updated' })
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || error?.message || 'Unable to assign team' })
    }
  }

  const activeTeam = useMemo(() => {
    if (!selected) return []
    return employees.filter((emp) => selected.assignedEmployeeIds?.includes(emp.employeeId || emp.id || emp._id))
  }, [employees, selected])

  const stats = useMemo(() => {
    const total = rows.length
    const active = rows.filter((item) => item.status === 'active').length
    const inactive = rows.filter((item) => item.status === 'inactive').length
    const teamMembers = rows.reduce((sum, item) => sum + (item.assignedEmployeeIds?.length || 0), 0)
    return { total, active, inactive, teamMembers }
  }, [rows])

  return (
    <section className="section-layout company-admin-managers-page">
      <PageHeader
        title={title}
        description="Manage managers, departments, and team assignments with company-level access control."
        breadcrumb={breadcrumb}
        primaryActionLabel="Add Manager"
        onPrimaryAction={openAdd}
      />

      {toast ? <div className={`toast ${toast.type === 'success' ? 'toast-success' : 'toast-error'}`}>{toast.message}</div> : null}

      <div className="managers-stats-wrap" style={{ marginBottom: 16 }}>
        <div className="stats-grid premium-stats-grid">
          <StatCard title="Total Managers" value={stats.total} trend="Manager workforce count" trendTone="info" icon={Users} />
          <StatCard title="Active Managers" value={stats.active} trend="Currently active" trendTone="success" icon={UserCheck} />
          <StatCard title="Inactive Managers" value={stats.inactive} trend="Paused accounts" trendTone="warning" icon={UserX} />
          <StatCard title="Total Team Assignments" value={stats.teamMembers} trend="Assigned employees" trendTone="info" icon={BadgeCheck} />
        </div>
      </div>

      <div className="panel filters-panel">
        <div className="filters-row admin-filters-grid">
          <div className="search-wrap">
            <label>Search</label>
            <SearchBar value={searchDraft} onChange={setSearchDraft} placeholder="Search by manager name, email, or phone" />
          </div>

          <FilterDropdown
            label="Department"
            value={departmentFilter}
            onChange={setDepartmentFilter}
            options={[{ value: 'all', label: 'All Departments' }, ...DEPARTMENTS.map((dept) => ({ value: dept.id, label: dept.name }))]}
          />

          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]}
          />
        </div>

        <div className="actions-row" style={{ marginTop: 10 }}>
          <Button variant="ghost" onClick={() => setSearchQuery(searchDraft)}>Apply Search</Button>
          <Button variant="ghost" onClick={() => {
            setSearchDraft('')
            setSearchQuery('')
            setDepartmentFilter('all')
            setStatusFilter('all')
          }}><RefreshCw size={14} /> Reset</Button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Manager Records</h3>
        </div>

        {loading ? null : filteredRows.length === 0 ? (
          <EmptyState title="No managers found" description="Try changing search or filter criteria." />
        ) : (
          <div className="table-wrap manager-records-table">
            <div className="table-meta"><p>{filteredRows.length} records</p></div>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Team Size</th>
                  <th>Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.email}</td>
                    <td>{row.phone}</td>
                    <td>{departmentMap[row.departmentId] || '-'}</td>
                    <td><span className={`badge badge-${row.status}`}>{row.status}</span></td>
                    <td>{row.assignedEmployeeIds?.length || 0}</td>
                    <td>{formatDateTime(row.updatedAt)}</td>
                    <td>
                      <div className="table-actions">
                        <button className="text-btn action-edit" onClick={() => { setPendingEditRow(row); setEditConfirmOpen(true) }}>Edit</button>
                        <button className="text-btn action-assign" onClick={() => openAssign(row)}>Assign Team</button>
                        <button className="text-btn action-view" onClick={() => openTeam(row)}>View Team</button>
                        <button className="text-btn action-toggle" onClick={() => onToggleStatus(row)}>{row.status === 'active' ? 'Deactivate' : 'Activate'}</button>
                        <button className="text-btn danger action-delete" onClick={() => { setSelected(row); setConfirmOpen(true) }}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={formOpen} title={selected ? 'Edit Manager' : 'Add Manager'} onClose={() => setFormOpen(false)}>
        <form className="modal-form" onSubmit={onSubmit}>
          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Manager Info</h4>
              <p>Capture manager profile and contact identity.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FormInput label="Manager Name" value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} />
              <FormInput label="Work Email" value={form.email} onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))} />
              {formErrors.name ? <p className="error">{formErrors.name}</p> : null}
              {formErrors.email ? <p className="error">{formErrors.email}</p> : null}
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Work Details</h4>
              <p>Define employment code, role designation and reporting unit.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FormInput label="Employee Code" value={form.employeeCode} onChange={(event) => setForm((prev) => ({ ...prev, employeeCode: event.target.value }))} />
              <FormInput label="Phone Number" value={form.phone} onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))} />
              {formErrors.employeeCode ? <p className="error">{formErrors.employeeCode}</p> : null}
              {formErrors.phone ? <p className="error">{formErrors.phone}</p> : null}

              <FormInput label="Designation" value={form.designation} onChange={(event) => setForm((prev) => ({ ...prev, designation: event.target.value }))} />
              <FilterDropdown
                label="Department"
                value={form.departmentId}
                onChange={(value) => setForm((prev) => ({ ...prev, departmentId: value }))}
                options={[{ value: '', label: 'Select Department' }, ...DEPARTMENTS.map((dept) => ({ value: dept.id, label: dept.name }))]}
              />
              {formErrors.designation ? <p className="error">{formErrors.designation}</p> : null}
              {formErrors.departmentId ? <p className="error">{formErrors.departmentId}</p> : null}
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Account Setup</h4>
              <p>Create login credentials and account activation status.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FormInput label="Login Email (ID)" value={form.loginEmail} onChange={(event) => setForm((prev) => ({ ...prev, loginEmail: event.target.value }))} />
              <FilterDropdown
                label="Status"
                value={form.status}
                onChange={(value) => setForm((prev) => ({ ...prev, status: value }))}
                options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]}
              />
              {formErrors.loginEmail ? <p className="error">{formErrors.loginEmail}</p> : null}

              <FormInput
                label={selected ? 'New Password (Optional)' : 'Password'}
                type="password"
                value={form.password}
                onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
              />
              <FormInput
                label={selected ? 'Confirm New Password' : 'Confirm Password'}
                type="password"
                value={form.confirmPassword}
                onChange={(event) => setForm((prev) => ({ ...prev, confirmPassword: event.target.value }))}
              />
              {formErrors.password ? <p className="error">{formErrors.password}</p> : null}
              {formErrors.confirmPassword ? <p className="error">{formErrors.confirmPassword}</p> : null}
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Salary Information</h4>
              <p>Add salary details for payroll and reporting records.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FormInput label="Salary Amount" type="number" value={form.salaryAmount} onChange={(event) => setForm((prev) => ({ ...prev, salaryAmount: event.target.value }))} />
              <FilterDropdown
                label="Currency"
                value={form.salaryCurrency}
                onChange={(value) => setForm((prev) => ({ ...prev, salaryCurrency: value }))}
                options={[{ value: 'INR', label: 'INR' }, { value: 'USD', label: 'USD' }, { value: 'EUR', label: 'EUR' }]}
              />
              <FilterDropdown
                label="Frequency"
                value={form.salaryFrequency}
                onChange={(value) => setForm((prev) => ({ ...prev, salaryFrequency: value }))}
                options={[{ value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }, { value: 'hourly', label: 'Hourly' }]}
              />
              <FormInput label="Effective From" type="date" value={form.salaryEffectiveFrom} onChange={(event) => setForm((prev) => ({ ...prev, salaryEffectiveFrom: event.target.value }))} />
            </div>
          </div>

          <Button type="submit">{selected ? 'Save Changes' : 'Create Manager'}</Button>
        </form>
      </Modal>

      <Modal open={assignOpen} title={`Assign Team - ${selected?.name || ''}`} onClose={() => setAssignOpen(false)}>
        <div className="modal-form">
          <div className="checkbox-grid">
            {employees.map((emp) => (
              <label key={emp.id} className="checkbox-item">
                <input
                  type="checkbox"
                  checked={assignedEmployeeIds.includes(emp.employeeId || emp.id || emp._id)}
                  onChange={() => {
                    const nextId = emp.employeeId || emp.id || emp._id
                    setAssignedEmployeeIds((prev) => (prev.includes(nextId) ? prev.filter((item) => item !== nextId) : [...prev, nextId]))
                  }}
                />
                <span>{emp.name} - {departmentMap[emp.departmentId] || emp.departmentName || '-'}</span>
              </label>
            ))}
          </div>
          <div className="actions-row">
            <Button variant="ghost" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={onAssignEmployees}>Save Team Assignment</Button>
          </div>
        </div>
      </Modal>

      <Modal open={teamOpen} title={`Team Members - ${selected?.name || ''}`} onClose={() => setTeamOpen(false)}>
        {activeTeam.length === 0 ? (
          <EmptyState title="No team members assigned" description="Use Assign Team to map employees under this manager." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {activeTeam.map((member) => (
                  <tr key={member.id}>
                    <td>{member.name}</td>
                    <td>{member.email}</td>
                    <td>{departmentMap[member.departmentId] || '-'}</td>
                    <td><span className={`badge badge-${member.status}`}>{member.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={editConfirmOpen}
        title="Edit Manager"
        message={`Edit details for ${pendingEditRow?.name || 'this manager'}?`}
        onCancel={() => setEditConfirmOpen(false)}
        onConfirm={() => {
          if (pendingEditRow) openEdit(pendingEditRow)
          setEditConfirmOpen(false)
          setPendingEditRow(null)
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Manager"
        message={`Delete ${selected?.name || 'this manager'} from manager records?`}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={onDelete}
      />
    </section>
  )
}

export default CompanyAdminManagersPage
