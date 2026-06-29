import { useEffect, useMemo, useState } from 'react'
import { Building2, Download, RefreshCw, UserCheck, UserRound, UserX } from 'lucide-react'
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
  createEmployee as createEmployeeApi,
  deleteEmployee as deleteEmployeeApi,
  getEmployees as getEmployeesApi,
  getManagers as getManagersApi,
  updateEmployee as updateEmployeeApi,
  updateEmployeeStatus as updateEmployeeStatusApi
} from '../api/adminEmployeeApi'

const STORAGE_KEY = 'company_admin_employees_v2'
const FORM_DRAFT_KEY = 'company_admin_employee_form_draft_v1'
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const DEPARTMENTS = [
  { id: 'eng', name: 'Engineering' },
  { id: 'product', name: 'Product' },
  { id: 'sales', name: 'Sales' },
  { id: 'hr', name: 'HR' },
  { id: 'finance', name: 'Finance' },
  { id: 'design', name: 'Design' }
]

const FALLBACK_MANAGERS = [
  { id: 'mgr-201', name: 'Anita Sharma', departmentId: 'eng' },
  { id: 'mgr-202', name: 'Ritesh Nair', departmentId: 'sales' },
  { id: 'mgr-203', name: 'Pooja Iyer', departmentId: 'product' },
  { id: 'mgr-204', name: 'Imran Ali', departmentId: 'design' }
]

const initialRows = [
  {
    id: 'emp-001',
    employeeId: 'EMP001',
    name: 'Arjun Mehta',
    email: 'arjun.mehta@acme.com',
    phone: '+91-9810011001',
    departmentId: 'eng',
    managerId: 'mgr-201',
    designation: 'Software Engineer',
    joiningDate: '2025-09-12',
    status: 'active',
    createdAt: '2026-05-20T09:40:00.000Z',
    updatedAt: '2026-06-01T08:10:00.000Z'
  },
  {
    id: 'emp-002',
    employeeId: 'EMP002',
    name: 'Kritika Jain',
    email: 'kritika.jain@acme.com',
    phone: '+91-9810011002',
    departmentId: 'product',
    managerId: 'mgr-203',
    designation: 'Product Analyst',
    joiningDate: '2025-10-05',
    status: 'active',
    createdAt: '2026-05-19T12:20:00.000Z',
    updatedAt: '2026-06-01T07:55:00.000Z'
  },
  {
    id: 'emp-003',
    employeeId: 'EMP003',
    name: 'Naman Verma',
    email: 'naman.verma@acme.com',
    phone: '+91-9810011003',
    departmentId: 'sales',
    managerId: 'mgr-202',
    designation: 'Sales Executive',
    joiningDate: '2025-11-18',
    status: 'inactive',
    createdAt: '2026-05-18T16:30:00.000Z',
    updatedAt: '2026-05-30T14:10:00.000Z'
  }
]

const initialForm = {
  employeeId: '',
  name: '',
  email: '',
  loginEmail: '',
  password: '',
  confirmPassword: '',
  phone: '',
  address: '',
  gender: '',
  departmentId: '',
  managerId: '',
  designation: '',
  joiningDate: '',
  status: 'active',
  salaryAmount: '',
  salaryCurrency: 'INR',
  salaryFrequency: 'monthly',
  salaryEffectiveFrom: '',
  bankName: '',
  accountHolder: '',
  accountNumber: '',
  ifsc: '',
  emergencyName: '',
  emergencyRelation: '',
  emergencyPhone: ''
}

const formatDate = (value) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const normalizeEmployeeRow = (item = {}) => {
  const employeeId = String(item.employeeId || item.employeeCode || '').trim().toUpperCase()
  const name = String(item.name || item.employeeName || item.fullName || '').trim()
  const email = String(item.email || item.loginEmail || '').trim().toLowerCase()
  const id = String(item.id || item._id || employeeId || email || name || '').trim()

  return {
    ...item,
    id,
    _id: String(item._id || id),
    employeeId,
    employeeCode: String(item.employeeCode || employeeId || '').trim().toUpperCase(),
    name,
    employeeName: String(item.employeeName || name || '').trim(),
    fullName: String(item.fullName || name || '').trim(),
    email,
    loginEmail: String(item.loginEmail || email || '').trim().toLowerCase(),
    phone: String(item.phone || '').trim(),
    address: String(item.address || '').trim(),
    gender: String(item.gender || '').trim(),
    departmentId: String(item.departmentId || '').trim(),
    departmentName: String(item.departmentName || item.department || '').trim(),
    managerId: String(item.managerId || '').trim(),
    managerName: String(item.managerName || '').trim(),
    designation: String(item.designation || item.roleTitle || item.jobTitle || '').trim(),
    roleTitle: String(item.roleTitle || item.designation || '').trim(),
    jobTitle: String(item.jobTitle || item.designation || '').trim(),
    joiningDate: String(item.joiningDate || '').slice(0, 10),
    status: String(item.status || 'active').trim().toLowerCase(),
    salaryAmount: String(item.salaryAmount || item.monthlySalary || '').trim(),
    monthlySalary: String(item.monthlySalary || item.salaryAmount || '').trim(),
    salaryCurrency: String(item.salaryCurrency || 'INR').trim().toUpperCase(),
    salaryFrequency: String(item.salaryFrequency || 'monthly').trim().toLowerCase(),
    salaryEffectiveFrom: String(item.salaryEffectiveFrom || '').slice(0, 10),
    bankName: String(item.bankName || '').trim(),
    accountHolder: String(item.accountHolder || '').trim(),
    accountNumber: String(item.accountNumber || '').trim(),
    ifsc: String(item.ifsc || '').trim().toUpperCase(),
    emergencyName: String(item.emergencyName || '').trim(),
    emergencyRelation: String(item.emergencyRelation || '').trim(),
    emergencyPhone: String(item.emergencyPhone || '').trim(),
    createdAt: item.createdAt || null,
    updatedAt: item.updatedAt || null
  }
}

const readEmployeeCache = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return []
    const parsed = JSON.parse(saved)
    if (!Array.isArray(parsed)) return []
    return parsed.map((item) => normalizeEmployeeRow(item)).filter((item) => item.employeeId && item.name)
  } catch (_err) {
    return []
  }
}

const mergeEmployees = (primary = [], secondary = []) => {
  const merged = new Map()
  for (const item of [...primary, ...secondary]) {
    const row = normalizeEmployeeRow(item)
    const key = row.employeeId || row.id || row.email
    if (!key) continue
    merged.set(String(key).toUpperCase(), row)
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
    // Ignore storage failures so the employee form still works normally.
  }
}

const clearFormDraft = () => {
  try {
    localStorage.removeItem(FORM_DRAFT_KEY)
  } catch (_error) {
    // Ignore storage cleanup failures.
  }
}

function CompanyAdminEmployeesPage({ embedded = false, title = 'Employees', breadcrumb = ['Company Admin', 'Employees'] }) {
  const [rows, setRows] = useState([])
  const [managers, setManagers] = useState([])
  const [loading, setLoading] = useState(true)

  const [searchDraft, setSearchDraft] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [managerFilter, setManagerFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [toast, setToast] = useState(null)

  const [formOpen, setFormOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [editConfirmOpen, setEditConfirmOpen] = useState(false)

  const [selected, setSelected] = useState(null)
  const [pendingEditRow, setPendingEditRow] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [formErrors, setFormErrors] = useState({})

  useEffect(() => {
    let cancelled = false

    const seedBackendFromCache = async (serverRows = [], cachedRows = []) => {
      const serverKeys = new Set(serverRows.map((item) => String(item.employeeId || item.employeeCode || item.id || item._id || '').trim().toUpperCase()).filter(Boolean))
      const missing = cachedRows.filter((item) => {
        const key = String(item.employeeId || item.employeeCode || item.id || item._id || '').trim().toUpperCase()
        return key && !serverKeys.has(key)
      })

      if (missing.length === 0) return

      await Promise.all(missing.map((item) => createEmployeeApi({
        employeeId: item.employeeId || item.employeeCode || item.id || '',
        employeeCode: item.employeeCode || item.employeeId || item.id || '',
        name: item.name,
        employeeName: item.employeeName || item.name,
        fullName: item.fullName || item.name,
        email: item.email,
        loginEmail: item.loginEmail || item.email,
        phone: item.phone,
        address: item.address || '',
        gender: item.gender || '',
        departmentId: item.departmentId || '',
        departmentName: item.departmentName || '',
        department: item.departmentName || '',
        managerId: item.managerId || '',
        managerName: item.managerName || '',
        designation: item.designation || '',
        roleTitle: item.roleTitle || item.designation || '',
        jobTitle: item.jobTitle || item.designation || '',
        joiningDate: item.joiningDate || '',
        status: item.status || 'active',
        salaryAmount: item.salaryAmount || item.monthlySalary || '',
        monthlySalary: item.monthlySalary || item.salaryAmount || '',
        salaryCurrency: item.salaryCurrency || 'INR',
        salaryFrequency: item.salaryFrequency || 'monthly',
        salaryEffectiveFrom: item.salaryEffectiveFrom || '',
        bankName: item.bankName || '',
        accountHolder: item.accountHolder || '',
        accountNumber: item.accountNumber || '',
        ifsc: item.ifsc || '',
        emergencyName: item.emergencyName || '',
        emergencyRelation: item.emergencyRelation || '',
        emergencyPhone: item.emergencyPhone || '',
        role: 'employee',
        source: 'company-admin-cache'
      }).catch(() => null)))
    }

    const loadEmployees = async () => {
      setLoading(true)
      try {
        const [employeeRes, managerRes, cachedRows] = await Promise.all([
          getEmployeesApi({ limit: 1000, status: 'all' }).catch(() => null),
          getManagersApi({ limit: 1000, status: 'all' }).catch(() => null),
          Promise.resolve(readEmployeeCache())
        ])

        const serverRows = Array.isArray(employeeRes?.items)
          ? employeeRes.items
          : Array.isArray(employeeRes?.data)
            ? employeeRes.data
            : []
        const serverManagers = Array.isArray(managerRes?.items)
          ? managerRes.items
          : Array.isArray(managerRes?.data)
            ? managerRes.data
            : []

        const fallbackRows = serverRows.length > 0
          ? serverRows
          : (cachedRows.length > 0 ? cachedRows : initialRows.map((item) => normalizeEmployeeRow(item)))
        const merged = mergeEmployees(serverRows, cachedRows.length > 0 ? cachedRows : [])
        if (!cancelled) {
          setRows(merged.length > 0 ? merged : fallbackRows)
          setManagers(serverManagers.length > 0 ? serverManagers : FALLBACK_MANAGERS)
          setLoading(false)
        }

        if (cachedRows.length > 0) {
          await seedBackendFromCache(serverRows, cachedRows)
        } else if (serverRows.length === 0) {
          await seedBackendFromCache([], initialRows.map((item) => normalizeEmployeeRow(item)))
        }
      } catch (_err) {
        const fallback = readEmployeeCache()
        const nextRows = fallback.length > 0 ? fallback : initialRows.map((item) => normalizeEmployeeRow(item))
        if (!cancelled) {
          setRows(nextRows)
          setManagers(FALLBACK_MANAGERS)
          setLoading(false)
        }
      }
    }

    loadEmployees()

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
    const timer = setTimeout(() => setToast(null), 2500)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!formOpen) return
    writeFormDraft(getDraftKey(selected?.id), form)
  }, [form, formOpen, selected?.id])

  const departmentMap = useMemo(() => Object.fromEntries(DEPARTMENTS.map((item) => [item.id, item.name])), [])
  const managerMap = useMemo(() => Object.fromEntries(managers.map((item) => [String(item.id || item._id), item.name])), [managers])

  const buildPayload = (source = {}) => ({
    employeeId: String(source.employeeId || '').trim().toUpperCase(),
    employeeCode: String(source.employeeId || source.employeeCode || '').trim().toUpperCase(),
    name: String(source.name || '').trim(),
    employeeName: String(source.name || '').trim(),
    fullName: String(source.name || '').trim(),
    email: String(source.email || '').trim().toLowerCase(),
    loginEmail: String(source.loginEmail || source.email || '').trim().toLowerCase(),
    phone: String(source.phone || '').trim(),
    address: String(source.address || '').trim(),
    gender: String(source.gender || '').trim(),
    departmentId: String(source.departmentId || '').trim(),
    departmentName: departmentMap[source.departmentId] || String(source.departmentName || '').trim(),
    department: departmentMap[source.departmentId] || String(source.departmentName || '').trim(),
    managerId: String(source.managerId || '').trim(),
    managerName: managerMap[source.managerId] || String(source.managerName || '').trim(),
    designation: String(source.designation || '').trim(),
    roleTitle: String(source.designation || '').trim(),
    jobTitle: String(source.designation || '').trim(),
    joiningDate: String(source.joiningDate || '').trim(),
    status: String(source.status || 'active').trim().toLowerCase(),
    salaryAmount: Number(source.salaryAmount || source.monthlySalary || 0),
    monthlySalary: Number(source.salaryAmount || source.monthlySalary || 0),
    salaryCurrency: String(source.salaryCurrency || 'INR').trim().toUpperCase(),
    salaryFrequency: String(source.salaryFrequency || 'monthly').trim().toLowerCase(),
    salaryEffectiveFrom: String(source.salaryEffectiveFrom || '').trim(),
    bankName: String(source.bankName || '').trim(),
    accountHolder: String(source.accountHolder || '').trim(),
    accountNumber: String(source.accountNumber || '').trim(),
    ifsc: String(source.ifsc || '').trim().toUpperCase(),
    emergencyName: String(source.emergencyName || '').trim(),
    emergencyRelation: String(source.emergencyRelation || '').trim(),
    emergencyPhone: String(source.emergencyPhone || '').trim(),
    role: 'employee',
    source: 'company-admin'
  })

  const visibleManagers = useMemo(() => {
    if (departmentFilter === 'all') return managers
    return managers.filter((item) => String(item.departmentId || '') === departmentFilter)
  }, [departmentFilter, managers])

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const bag = `${row.employeeId} ${row.name} ${row.email} ${row.phone}`.toLowerCase()
      const searchOk = searchQuery.trim() ? bag.includes(searchQuery.trim().toLowerCase()) : true
      const deptOk = departmentFilter === 'all' ? true : row.departmentId === departmentFilter
      const managerOk = managerFilter === 'all' ? true : row.managerId === managerFilter
      const statusOk = statusFilter === 'all' ? true : row.status === statusFilter
      return searchOk && deptOk && managerOk && statusOk
    })
  }, [rows, searchQuery, departmentFilter, managerFilter, statusFilter])

  const stats = useMemo(() => {
    const total = rows.length
    const active = rows.filter((item) => item.status === 'active').length
    const inactive = rows.filter((item) => item.status === 'inactive').length
    const departments = new Set(rows.map((item) => item.departmentId)).size
    return { total, active, inactive, departments }
  }, [rows])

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
      employeeId: row.employeeId,
      name: row.name,
      email: row.email,
      loginEmail: row.loginEmail || row.email || '',
      password: '',
      confirmPassword: '',
      phone: row.phone,
      address: row.address || '',
      gender: row.gender || '',
      departmentId: row.departmentId,
      managerId: row.managerId,
      designation: row.designation,
      joiningDate: row.joiningDate,
      status: row.status,
      salaryAmount: row.salaryAmount || row.monthlySalary || '',
      salaryCurrency: row.salaryCurrency || 'INR',
      salaryFrequency: row.salaryFrequency || 'monthly',
      salaryEffectiveFrom: row.salaryEffectiveFrom || '',
      bankName: row.bankName || '',
      accountHolder: row.accountHolder || '',
      accountNumber: row.accountNumber || '',
      ifsc: row.ifsc || '',
      emergencyName: row.emergencyName || '',
      emergencyRelation: row.emergencyRelation || '',
      emergencyPhone: row.emergencyPhone || ''
    }
    setForm(readFormDraft(draftKey) || baseForm)
    setFormErrors({})
    setFormOpen(true)
  }

  const validateForm = () => {
    const next = {}
    if (!form.employeeId.trim()) next.employeeId = 'Employee ID is required'
    if (!form.name.trim()) next.name = 'Name is required'
    if (!form.email.trim()) next.email = 'Email is required'
    else if (!EMAIL_REGEX.test(form.email.trim())) next.email = 'Invalid email format'
    if (!form.loginEmail.trim()) next.loginEmail = 'Login email is required'
    else if (!EMAIL_REGEX.test(form.loginEmail.trim())) next.loginEmail = 'Invalid login email format'
    if (!selected && !form.password.trim()) next.password = 'Password is required'
    if (form.password.trim() && form.password.trim().length < 8) next.password = 'Password must be at least 8 characters'
    if ((form.password || form.confirmPassword) && form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match'

    const duplicateEmpId = rows.some((item) => item.employeeId.toLowerCase() === form.employeeId.trim().toLowerCase() && item.id !== selected?.id)
    if (duplicateEmpId) next.employeeId = 'Employee ID already exists'

    const duplicateEmail = rows.some((item) => item.email.toLowerCase() === form.email.trim().toLowerCase() && item.id !== selected?.id)
    if (duplicateEmail) next.email = 'Email already exists'
    const duplicateLoginEmail = rows.some((item) => (item.loginEmail || '').toLowerCase() === form.loginEmail.trim().toLowerCase() && item.id !== selected?.id)
    if (duplicateLoginEmail) next.loginEmail = 'Login email already exists'

    if (form.phone.trim()) {
      const duplicatePhone = rows.some((item) => item.phone === form.phone.trim() && item.id !== selected?.id)
      if (duplicatePhone) next.phone = 'Phone already exists'
    }

    setFormErrors(next)
    return Object.keys(next).length === 0
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    if (!validateForm()) return

    const now = new Date().toISOString()
    const payload = {
      ...buildPayload(form),
      ...(form.password.trim() ? { password: form.password.trim() } : {}),
      updatedAt: now
    }

    try {
      if (selected?.id) {
        const res = await updateEmployeeApi(selected.id, payload)
        const updated = normalizeEmployeeRow(res?.item || res?.data?.item || res?.data || payload)
        setRows((prev) => prev.map((item) => (item.id === selected.id ? { ...item, ...updated } : item)))
        setSelected(updated)
        setToast({ type: 'success', message: res?.message || 'Employee updated successfully' })
      } else {
        const res = await createEmployeeApi(payload)
        const created = normalizeEmployeeRow(res?.item || res?.data?.item || res?.data || payload)
        setRows((prev) => [created, ...prev])
        setToast({ type: 'success', message: res?.message || 'Employee created successfully' })
      }

      setFormOpen(false)
      clearFormDraft()
      setSelected(null)
    } catch (err) {
      setToast({ type: 'error', message: err?.response?.data?.message || err?.message || 'Failed to save employee' })
    }
  }

  const onToggleStatus = async (row) => {
    const nextStatus = row.status === 'active' ? 'inactive' : 'active'
    try {
      const res = await updateEmployeeStatusApi(row.id, nextStatus)
      const updated = normalizeEmployeeRow(res?.item || res?.data?.item || res?.data || { ...row, status: nextStatus, updatedAt: new Date().toISOString() })
      setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, ...updated } : item)))
      setToast({ type: 'success', message: res?.message || `Employee ${nextStatus === 'active' ? 'activated' : 'deactivated'}` })
    } catch (err) {
      setToast({ type: 'error', message: err?.response?.data?.message || err?.message || 'Failed to update status' })
    }
  }

  const onDelete = async () => {
    if (!selected?.id) return
    try {
      const res = await deleteEmployeeApi(selected.id)
      setRows((prev) => prev.filter((item) => item.id !== selected.id))
      setConfirmOpen(false)
      setSelected(null)
      setToast({ type: 'success', message: res?.message || 'Employee deleted successfully' })
    } catch (err) {
      setToast({ type: 'error', message: err?.response?.data?.message || err?.message || 'Failed to delete employee' })
    }
  }

  const exportCsv = () => {
    const headers = ['Employee ID', 'Name', 'Email', 'Phone', 'Department', 'Manager', 'Designation', 'Status', 'Joining Date']
    const lines = filteredRows.map((row) => [
      row.employeeId,
      row.name,
      row.email,
      row.phone,
      departmentMap[row.departmentId] || '-',
      managerMap[row.managerId] || '-',
      row.designation,
      row.status,
      row.joiningDate
    ])
    const csv = [headers, ...lines]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `employees-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const formVisibleManagers = useMemo(
    () => managers.filter((item) => !form.departmentId || String(item.departmentId || '') === form.departmentId),
    [form.departmentId, managers]
  )

  const content = (
    <>
      {!embedded ? (
        <PageHeader
          title={title}
          description="Manage employee profiles, assignments, and lifecycle for your company."
          breadcrumb={breadcrumb}
          primaryActionLabel="Add Employee"
          onPrimaryAction={openAdd}
        />
      ) : null}

      {toast ? <div className={`toast ${toast.type === 'success' ? 'toast-success' : 'toast-error'}`}>{toast.message}</div> : null}

      <div className="employees-stats-wrap" style={{ marginBottom: 16 }}>
        <div className="stats-grid premium-stats-grid">
          <StatCard title="Total Employees" value={stats.total} trend="Company workforce count" trendTone="info" icon={UserRound} />
          <StatCard title="Active Employees" value={stats.active} trend="Currently working" trendTone="success" icon={UserCheck} />
          <StatCard title="Inactive Employees" value={stats.inactive} trend="Paused accounts" trendTone="warning" icon={UserX} />
          <StatCard title="Departments Covered" value={stats.departments} trend="Mapped departments" trendTone="info" icon={Building2} />
        </div>
      </div>

      <div className="panel filters-panel employee-filter-panel">
        <div className="filters-row admin-filters-grid employee-filters-grid">
          <div className="search-wrap">
            <label>Search</label>
            <SearchBar value={searchDraft} onChange={setSearchDraft} placeholder="Search by employee ID, name, email, phone" />
          </div>

          <FilterDropdown
            label="Department"
            value={departmentFilter}
            onChange={(value) => {
              setDepartmentFilter(value)
              setManagerFilter('all')
            }}
            options={[{ value: 'all', label: 'All Departments' }, ...DEPARTMENTS.map((item) => ({ value: item.id, label: item.name }))]}
          />

          <FilterDropdown
            label="Manager"
            value={managerFilter}
            onChange={setManagerFilter}
            options={[{ value: 'all', label: 'All Managers' }, ...visibleManagers.map((item) => ({ value: item.id, label: item.name }))]}
          />

          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]}
          />
        </div>

        <div className="actions-row employee-filter-actions" style={{ marginTop: 10 }}>
          <Button variant="ghost" onClick={() => setSearchQuery(searchDraft)}>Apply Search</Button>
          <Button variant="ghost" onClick={() => {
            setSearchDraft('')
            setSearchQuery('')
            setDepartmentFilter('all')
            setManagerFilter('all')
            setStatusFilter('all')
          }}><RefreshCw size={14} /> Reset Filters</Button>
          <Button variant="ghost" onClick={exportCsv}><Download size={14} /> Export</Button>
        </div>
      </div>

      <div className="panel employee-records-panel">
        <div className="panel-head">
          <h3>Employee Records</h3>
        </div>

        {loading ? null : filteredRows.length === 0 ? (
          <EmptyState title="No employees found" description="Adjust filters or add a new employee." />
        ) : (
          <div className="table-wrap employee-records-table">
            <div className="table-meta"><p>{filteredRows.length} records</p></div>
            <table>
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Manager</th>
                  <th>Status</th>
                  <th>Joining Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.employeeId}</td>
                    <td>{row.name}</td>
                    <td>{row.email}</td>
                    <td>{departmentMap[row.departmentId] || '-'}</td>
                    <td>{managerMap[row.managerId] || '-'}</td>
                    <td><span className={`badge badge-${row.status}`}>{row.status}</span></td>
                    <td>{formatDate(row.joiningDate)}</td>
                    <td>
                      <div className="table-actions">
                        <button className="text-btn action-view" onClick={() => { setSelected(row); setProfileOpen(true) }}>View</button>
                        <button className="text-btn action-edit" onClick={() => { setPendingEditRow(row); setEditConfirmOpen(true) }}>Edit</button>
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

      <Modal open={formOpen} title={selected ? 'Edit Employee' : 'Add Employee'} onClose={() => setFormOpen(false)}>
        <form className="modal-form company-form-modal" onSubmit={onSubmit}>
          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Employee Info</h4>
              <p>Basic identity and contact details for employee record.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FormInput label="Employee ID" value={form.employeeId} onChange={(e) => setForm((prev) => ({ ...prev, employeeId: e.target.value }))} />
              <FormInput label="Full Name" value={form.name} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} />
              {formErrors.employeeId ? <p className="error">{formErrors.employeeId}</p> : null}
              {formErrors.name ? <p className="error">{formErrors.name}</p> : null}

              <FormInput label="Work Email" value={form.email} onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))} />
              <FormInput label="Login Email" value={form.loginEmail} onChange={(e) => setForm((prev) => ({ ...prev, loginEmail: e.target.value }))} />
              <FormInput label="Phone Number" value={form.phone} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
              {formErrors.email ? <p className="error">{formErrors.email}</p> : null}
              {formErrors.loginEmail ? <p className="error">{formErrors.loginEmail}</p> : null}
              {formErrors.phone ? <p className="error">{formErrors.phone}</p> : null}

              <FilterDropdown
                label="Gender"
                value={form.gender}
                onChange={(value) => setForm((prev) => ({ ...prev, gender: value }))}
                options={[
                  { value: '', label: 'Select Gender' },
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                  { value: 'other', label: 'Other' }
                ]}
              />
              <FormInput label="Address" value={form.address} onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))} />
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Work Assignment</h4>
              <p>Department, manager, designation and joining details.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FilterDropdown
                label="Department"
                value={form.departmentId}
                onChange={(value) => setForm((prev) => ({ ...prev, departmentId: value, managerId: '' }))}
                options={[{ value: '', label: 'Select Department' }, ...DEPARTMENTS.map((item) => ({ value: item.id, label: item.name }))]}
              />
              <FilterDropdown
                label="Manager"
                value={form.managerId}
                onChange={(value) => setForm((prev) => ({ ...prev, managerId: value }))}
                options={[
                  { value: '', label: 'Select Manager' },
                  ...formVisibleManagers.map((item) => ({ value: String(item.id || item._id), label: item.name }))
                ]}
              />
              {formErrors.departmentId ? <p className="error">{formErrors.departmentId}</p> : null}
              {formErrors.managerId ? <p className="error">{formErrors.managerId}</p> : null}

              <FormInput label="Designation" value={form.designation} onChange={(e) => setForm((prev) => ({ ...prev, designation: e.target.value }))} />
              <FormInput label="Joining Date" type="date" value={form.joiningDate} onChange={(e) => setForm((prev) => ({ ...prev, joiningDate: e.target.value }))} />
              {formErrors.designation ? <p className="error">{formErrors.designation}</p> : null}
              {formErrors.joiningDate ? <p className="error">{formErrors.joiningDate}</p> : null}
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Account Controls</h4>
              <p>Set login details and employment status for access and workflows.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FilterDropdown
                label="Status"
                value={form.status}
                onChange={(value) => setForm((prev) => ({ ...prev, status: value }))}
                options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]}
              />
              <FormInput
                label={selected ? 'New Password (Optional)' : 'Password'}
                type="password"
                value={form.password}
                onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
              />
              <FormInput
                label={selected ? 'Confirm New Password' : 'Confirm Password'}
                type="password"
                value={form.confirmPassword}
                onChange={(e) => setForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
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
              <FormInput label="Salary Amount" type="number" value={form.salaryAmount} onChange={(e) => setForm((prev) => ({ ...prev, salaryAmount: e.target.value }))} />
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
              <FormInput label="Effective From" type="date" value={form.salaryEffectiveFrom} onChange={(e) => setForm((prev) => ({ ...prev, salaryEffectiveFrom: e.target.value }))} />
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Bank Details</h4>
              <p>Add account and bank information for payroll records.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FormInput label="Bank Name" value={form.bankName} onChange={(e) => setForm((prev) => ({ ...prev, bankName: e.target.value }))} />
              <FormInput label="Account Holder" value={form.accountHolder} onChange={(e) => setForm((prev) => ({ ...prev, accountHolder: e.target.value }))} />
              <FormInput label="Account Number" value={form.accountNumber} onChange={(e) => setForm((prev) => ({ ...prev, accountNumber: e.target.value }))} />
              <FormInput label="IFSC" value={form.ifsc} onChange={(e) => setForm((prev) => ({ ...prev, ifsc: e.target.value }))} />
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Emergency Contact</h4>
              <p>Keep emergency contact details for immediate communication.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FormInput label="Emergency Name" value={form.emergencyName} onChange={(e) => setForm((prev) => ({ ...prev, emergencyName: e.target.value }))} />
              <FormInput label="Emergency Relation" value={form.emergencyRelation} onChange={(e) => setForm((prev) => ({ ...prev, emergencyRelation: e.target.value }))} />
              <FormInput label="Emergency Phone" value={form.emergencyPhone} onChange={(e) => setForm((prev) => ({ ...prev, emergencyPhone: e.target.value }))} />
            </div>
          </div>

          <div className="modal-actions">
            <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit">{selected ? 'Save Changes' : 'Create Employee'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={profileOpen} title={`Employee Profile - ${selected?.name || ''}`} onClose={() => setProfileOpen(false)}>
        {!selected ? null : (
          <div className="modal-form">
            <div className="inline-action-card"><strong>Employee ID:</strong> <span>{selected.employeeId}</span></div>
            <div className="inline-action-card"><strong>Name:</strong> <span>{selected.name}</span></div>
            <div className="inline-action-card"><strong>Email:</strong> <span>{selected.email}</span></div>
            <div className="inline-action-card"><strong>Phone:</strong> <span>{selected.phone}</span></div>
            <div className="inline-action-card"><strong>Address:</strong> <span>{selected.address || '-'}</span></div>
            <div className="inline-action-card"><strong>Gender:</strong> <span>{selected.gender || '-'}</span></div>
            <div className="inline-action-card"><strong>Department:</strong> <span>{departmentMap[selected.departmentId] || '-'}</span></div>
            <div className="inline-action-card"><strong>Department ID:</strong> <span>{selected.departmentId || '-'}</span></div>
            <div className="inline-action-card"><strong>Manager:</strong> <span>{managerMap[selected.managerId] || '-'}</span></div>
            <div className="inline-action-card"><strong>Manager ID:</strong> <span>{selected.managerId || '-'}</span></div>
            <div className="inline-action-card"><strong>Designation:</strong> <span>{selected.designation}</span></div>
            <div className="inline-action-card"><strong>Joining Date:</strong> <span>{formatDate(selected.joiningDate)}</span></div>
            <div className="inline-action-card"><strong>Salary:</strong> <span>{selected.salaryAmount || selected.monthlySalary ? `${selected.salaryCurrency || 'INR'} ${selected.salaryAmount || selected.monthlySalary} (${selected.salaryFrequency || 'monthly'})` : '-'}</span></div>
            <div className="inline-action-card"><strong>Salary Effective From:</strong> <span>{formatDate(selected.salaryEffectiveFrom)}</span></div>
            <div className="inline-action-card"><strong>Bank Name:</strong> <span>{selected.bankName || '-'}</span></div>
            <div className="inline-action-card"><strong>Account Holder:</strong> <span>{selected.accountHolder || '-'}</span></div>
            <div className="inline-action-card"><strong>Account Number:</strong> <span>{selected.accountNumber || '-'}</span></div>
            <div className="inline-action-card"><strong>IFSC:</strong> <span>{selected.ifsc || '-'}</span></div>
            <div className="inline-action-card"><strong>Emergency Name:</strong> <span>{selected.emergencyName || '-'}</span></div>
            <div className="inline-action-card"><strong>Emergency Relation:</strong> <span>{selected.emergencyRelation || '-'}</span></div>
            <div className="inline-action-card"><strong>Emergency Phone:</strong> <span>{selected.emergencyPhone || '-'}</span></div>
            <div className="inline-action-card"><strong>Status:</strong> <span>{selected.status}</span></div>
            <div className="inline-action-card"><strong>Last Updated:</strong> <span>{formatDate(selected.updatedAt)}</span></div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={editConfirmOpen}
        title="Edit Employee"
        message={`Edit details for ${pendingEditRow?.name || 'this employee'}?`}
        onCancel={() => setEditConfirmOpen(false)}
        onConfirm={() => {
          if (pendingEditRow) openEdit(pendingEditRow)
          setEditConfirmOpen(false)
          setPendingEditRow(null)
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Employee"
        message={`Delete ${selected?.name || 'this employee'} from employee records?`}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={onDelete}
      />
    </>
  )

  if (embedded) return <div className="employee-management-embedded company-admin-employees-page">{content}</div>

  return (
    <section className="section-layout company-admin-employees-page">
      {content}
    </section>
  )
}

export default CompanyAdminEmployeesPage
