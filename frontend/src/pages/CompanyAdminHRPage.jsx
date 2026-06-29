import { useCallback, useEffect, useMemo, useState } from 'react'
import { BadgeCheck, RefreshCw, UserCheck, UserX, Users } from 'lucide-react'
import { createHR, deleteHR, getHRList, updateHR, updateHRStatus } from '../api/adminHrApi'
import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import SearchBar from '../components/ui/SearchBar'
import FilterDropdown from '../components/ui/FilterDropdown'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import FormInput from '../components/ui/FormInput'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const DEPARTMENTS = [
  { id: 'hr-ops', name: 'HR Operations' },
  { id: 'recruitment', name: 'Recruitment' },
  { id: 'lnd', name: 'L&D' },
  { id: 'payroll', name: 'Payroll' }
]

const ROLES = ['HR Admin', 'Recruitment Lead', 'Payroll Officer', 'L&D Coordinator']
const FORM_DRAFT_KEY = 'company_admin_hr_form_draft_v1'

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
  role: '',
  status: 'active',
  joiningDate: '',
  salaryAmount: '',
  salaryCurrency: 'INR',
  salaryFrequency: 'monthly',
  salaryEffectiveFrom: ''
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

const getErrorMessage = (error, fallback) => error?.response?.data?.message || error?.message || fallback

const getDraftKey = (selectedId) => (selectedId ? `edit:${selectedId}` : 'add')

const sanitizeDraftForm = (value = {}) => ({
  ...initialForm,
  ...value,
  password: '',
  confirmPassword: ''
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
    // Ignore storage failures so the HR form still works in private or restricted browsers.
  }
}

const clearFormDraft = () => {
  try {
    localStorage.removeItem(FORM_DRAFT_KEY)
  } catch (_error) {
    // Ignore storage cleanup failures.
  }
}

function CompanyAdminHRPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)

  const [searchDraft, setSearchDraft] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const [formOpen, setFormOpen] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
  const [roleOpen, setRoleOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [editConfirmOpen, setEditConfirmOpen] = useState(false)

  const [selected, setSelected] = useState(null)
  const [pendingEditRow, setPendingEditRow] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [formErrors, setFormErrors] = useState({})
  const [roleValue, setRoleValue] = useState('')

  const loadRows = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true)
    try {
      const response = await getHRList({
        search: searchQuery,
        department: departmentFilter,
        status: statusFilter
      })
      setRows(Array.isArray(response.data) ? response.data : [])
    } catch (error) {
      setToast({ type: 'error', message: getErrorMessage(error, 'Unable to load HR records') })
      setRows([])
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [departmentFilter, searchQuery, statusFilter])

  useEffect(() => {
    loadRows()
  }, [loadRows])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!formOpen) return
    writeFormDraft(getDraftKey(selected?.id), form)
  }, [form, formOpen, selected?.id])

  const departmentMap = useMemo(() => Object.fromEntries(DEPARTMENTS.map((dept) => [dept.id, dept.name])), [])

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const text = `${row.name} ${row.email} ${row.phone} ${row.role}`.toLowerCase()
      const searchOk = searchQuery.trim() ? text.includes(searchQuery.trim().toLowerCase()) : true
      const deptOk = departmentFilter === 'all' ? true : row.departmentId === departmentFilter
      const statusOk = statusFilter === 'all' ? true : row.status === statusFilter
      return searchOk && deptOk && statusOk
    })
  }, [rows, searchQuery, departmentFilter, statusFilter])

  const stats = useMemo(() => {
    const total = rows.length
    const active = rows.filter((item) => item.status === 'active').length
    const inactive = rows.filter((item) => item.status === 'inactive').length
    const roleAssigned = rows.filter((item) => item.role?.trim()).length
    return { total, active, inactive, roleAssigned }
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
      name: row.name,
      email: row.email,
      loginEmail: row.loginEmail || '',
      password: '',
      confirmPassword: '',
      phone: row.phone,
      employeeCode: row.employeeCode || '',
      designation: row.designation || '',
      departmentId: row.departmentId,
      role: row.role,
      status: row.status,
      joiningDate: row.joiningDate,
      salaryAmount: row.salaryAmount || row.monthlySalary || '',
      salaryCurrency: row.salaryCurrency || 'INR',
      salaryFrequency: row.salaryFrequency || 'monthly',
      salaryEffectiveFrom: row.salaryEffectiveFrom || ''
    }
    setForm(readFormDraft(draftKey) || baseForm)
    setFormErrors({})
    setFormOpen(true)
  }

  const openView = (row) => {
    setSelected(row)
    setViewOpen(true)
  }

  const openAssignRole = (row) => {
    setSelected(row)
    setRoleValue(row.role || '')
    setRoleOpen(true)
  }

  const validateForm = () => {
    const next = {}
    const email = form.email.trim().toLowerCase()
    const loginEmail = form.loginEmail.trim().toLowerCase()
    const phone = form.phone.trim()
    const employeeCode = form.employeeCode.trim().toLowerCase()
    const password = form.password.trim()

    if (email && !EMAIL_REGEX.test(email)) next.email = 'Enter a valid email'
    if (loginEmail && !EMAIL_REGEX.test(loginEmail)) next.loginEmail = 'Enter a valid login email'
    if (password && password.length < 8) next.password = 'Password must be at least 8 characters'
    if (password && form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match'

    if (email) {
      const duplicateEmail = rows.some((item) => (item.email || '').toLowerCase() === email && item.id !== selected?.id)
      if (duplicateEmail) next.email = 'This email is already used by another HR'
    }

    if (loginEmail) {
      const duplicateLoginEmail = rows.some((item) => (item.loginEmail || '').toLowerCase() === loginEmail && item.id !== selected?.id)
      if (duplicateLoginEmail) next.loginEmail = 'This login email is already used by another HR'
    }

    if (phone) {
      const duplicatePhone = rows.some((item) => item.phone === phone && item.id !== selected?.id)
      if (duplicatePhone) next.phone = 'This phone number is already used by another HR'
    }

    if (employeeCode) {
      const duplicateCode = rows.some((item) => (item.employeeCode || '').toLowerCase() === employeeCode && item.id !== selected?.id)
      if (duplicateCode) next.employeeCode = 'This employee code is already used by another HR'
    }

    setFormErrors(next)
    return Object.keys(next).length === 0
  }

  const buildPayload = () => ({
    name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    loginEmail: form.loginEmail.trim().toLowerCase(),
    phone: form.phone.trim(),
    employeeCode: form.employeeCode.trim().toUpperCase(),
    designation: form.designation.trim(),
    departmentId: form.departmentId,
    departmentName: departmentMap[form.departmentId] || form.departmentId,
    role: form.role.trim(),
    status: form.status,
    joiningDate: form.joiningDate.trim(),
    salaryAmount: Number(form.salaryAmount || 0),
    monthlySalary: Number(form.salaryAmount || 0),
    salaryCurrency: form.salaryCurrency,
    salaryFrequency: form.salaryFrequency,
    salaryEffectiveFrom: form.salaryEffectiveFrom,
    ...(form.password.trim() ? { password: form.password.trim() } : {})
  })

  const onSubmit = async (event) => {
    event.preventDefault()
    if (!validateForm()) return

    try {
      const payload = buildPayload()
      if (selected) {
        await updateHR(selected.id, payload)
        setToast({ type: 'success', message: 'HR record updated successfully' })
      } else {
        const response = await createHR(payload)
        const createdLoginEmail = response?.data?.loginEmail || payload.loginEmail || payload.email
        setToast({ type: 'success', message: `HR record created. Login with ${createdLoginEmail}` })
      }

      await loadRows({ quiet: true })
      clearFormDraft()
      setFormOpen(false)
      setSelected(null)
    } catch (error) {
      setToast({ type: 'error', message: getErrorMessage(error, 'Unable to save HR record') })
    }
  }

  const onToggleStatus = async (row) => {
    const nextStatus = row.status === 'active' ? 'inactive' : 'active'
    try {
      await updateHRStatus(row.id, nextStatus)
      await loadRows({ quiet: true })
      setToast({ type: 'success', message: `HR ${nextStatus === 'active' ? 'activated' : 'deactivated'}` })
    } catch (error) {
      setToast({ type: 'error', message: getErrorMessage(error, 'Unable to update HR status') })
    }
  }

  const onSaveRole = async () => {
    if (!selected?.id) return
    try {
      await updateHR(selected.id, { role: roleValue })
      await loadRows({ quiet: true })
      setRoleOpen(false)
      setToast({ type: 'success', message: 'Role assignment updated' })
    } catch (error) {
      setToast({ type: 'error', message: getErrorMessage(error, 'Unable to update role assignment') })
    }
  }

  const onDelete = async () => {
    if (!selected?.id) return
    try {
      await deleteHR(selected.id)
      await loadRows({ quiet: true })
      setConfirmOpen(false)
      setToast({ type: 'success', message: 'HR record deleted successfully' })
      setSelected(null)
    } catch (error) {
      setToast({ type: 'error', message: getErrorMessage(error, 'Unable to delete HR record') })
    }
  }

  return (
    <section className="section-layout company-admin-hr-page">
      <PageHeader
        title="HR Management"
        description="Manage HR records, roles, and account status with clear actions."
        breadcrumb={['Company Admin', 'HR Management']}
        primaryActionLabel="Add HR"
        onPrimaryAction={openAdd}
        primaryActionClassName="hr-page-add-btn"
      />

      {toast ? <div className={`toast ${toast.type === 'success' ? 'toast-success' : 'toast-error'}`}>{toast.message}</div> : null}

      <div className="hr-stats-wrap" style={{ marginBottom: 16 }}>
        <div className="stats-grid premium-stats-grid">
          <StatCard title="Total HR" value={stats.total} trend="HR workforce count" trendTone="info" icon={Users} />
          <StatCard title="Active HR" value={stats.active} trend="Currently working" trendTone="success" icon={UserCheck} />
          <StatCard title="Inactive HR" value={stats.inactive} trend="Paused accounts" trendTone="warning" icon={UserX} />
          <StatCard title="Roles Assigned" value={stats.roleAssigned} trend="Role mapped staff" trendTone="info" icon={BadgeCheck} />
        </div>
      </div>

      <div className="panel filters-panel">
        <div className="filters-row admin-filters-grid">
          <div className="search-wrap">
            <label>Search</label>
            <SearchBar value={searchDraft} onChange={setSearchDraft} placeholder="Search by HR name, email, phone, or role" />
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
          <h3>HR Records</h3>
        </div>

        {loading ? null : filteredRows.length === 0 ? (
          <EmptyState title="No HR records found" description="Try changing search or filter criteria." />
        ) : (
          <div className="table-wrap hr-records-table">
            <div className="table-meta"><p>{filteredRows.length} records</p></div>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Department</th>
                  <th>Role</th>
                  <th>Status</th>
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
                    <td>{row.role || '-'}</td>
                    <td><span className={`badge badge-${row.status}`}>{row.status}</span></td>
                    <td>{formatDateTime(row.updatedAt)}</td>
                    <td>
                      <div className="table-actions">
                        <button className="text-btn action-view" onClick={() => openView(row)}>View</button>
                        <button className="text-btn action-edit" onClick={() => { setPendingEditRow(row); setEditConfirmOpen(true) }}>Edit</button>
                        <button className="text-btn action-assign" onClick={() => openAssignRole(row)}>Assign Role</button>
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

      <Modal open={formOpen} title={selected ? 'Edit HR' : 'Add HR'} onClose={() => setFormOpen(false)}>
        <form className="modal-form" onSubmit={onSubmit}>
          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>HR Info</h4>
              <p>Capture HR profile and organization mapping details.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FormInput label="HR Name" value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} />
              <FormInput label="Work Email" value={form.email} onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))} />
              {formErrors.name ? <p className="error">{formErrors.name}</p> : null}
              {formErrors.email ? <p className="error">{formErrors.email}</p> : null}
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Work Details</h4>
              <p>Assign HR code, department, role and joining details.</p>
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

              <FilterDropdown
                label="Role"
                value={form.role}
                onChange={(value) => setForm((prev) => ({ ...prev, role: value }))}
                options={[{ value: '', label: 'Select Role' }, ...ROLES.map((role) => ({ value: role, label: role }))]}
              />
              <FormInput
                label="Joining Date (DD-MM-YYYY)"
                value={form.joiningDate}
                onChange={(event) => setForm((prev) => ({ ...prev, joiningDate: event.target.value }))}
              />
              {formErrors.joiningDate ? <p className="error">{formErrors.joiningDate}</p> : null}
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Account Setup</h4>
              <p>Create login credentials and access status controls.</p>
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

          <Button type="submit">{selected ? 'Save Changes' : 'Create HR'}</Button>
        </form>
      </Modal>

      <Modal open={viewOpen} title={`HR Details - ${selected?.name || ''}`} onClose={() => setViewOpen(false)}>
        <div className="modal-form">
          <p><strong>Name:</strong> {selected?.name || '-'}</p>
          <p><strong>Email:</strong> {selected?.email || '-'}</p>
          <p><strong>Phone:</strong> {selected?.phone || '-'}</p>
          <p><strong>Employee Code:</strong> {selected?.employeeCode || '-'}</p>
          <p><strong>Designation:</strong> {selected?.designation || '-'}</p>
          <p><strong>Login ID:</strong> {selected?.loginEmail || '-'}</p>
          <p><strong>Department:</strong> {departmentMap[selected?.departmentId] || '-'}</p>
          <p><strong>Role:</strong> {selected?.role || '-'}</p>
          <p><strong>Joining Date:</strong> {selected?.joiningDate || '-'}</p>
          <p><strong>Salary:</strong> {selected?.salaryAmount || selected?.monthlySalary ? `${selected?.salaryCurrency || 'INR'} ${selected?.salaryAmount || selected?.monthlySalary} (${selected?.salaryFrequency || 'monthly'})` : '-'}</p>
          <p><strong>Salary Effective From:</strong> {selected?.salaryEffectiveFrom || '-'}</p>
          <p><strong>Status:</strong> {selected?.status || '-'}</p>
          <p><strong>Updated:</strong> {formatDateTime(selected?.updatedAt)}</p>
        </div>
      </Modal>

      <Modal open={roleOpen} title={`Assign Role - ${selected?.name || ''}`} onClose={() => setRoleOpen(false)}>
        <div className="modal-form">
          <FilterDropdown
            label="Role"
            value={roleValue}
            onChange={setRoleValue}
            options={[{ value: '', label: 'Select Role' }, ...ROLES.map((role) => ({ value: role, label: role }))]}
          />
          <div className="actions-row">
            <Button variant="ghost" onClick={() => setRoleOpen(false)}>Cancel</Button>
            <Button onClick={onSaveRole}>Save Role</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={editConfirmOpen}
        title="Edit HR Record"
        message={`Edit details for ${pendingEditRow?.name || 'this HR record'}?`}
        onCancel={() => setEditConfirmOpen(false)}
        onConfirm={() => {
          if (pendingEditRow) openEdit(pendingEditRow)
          setEditConfirmOpen(false)
          setPendingEditRow(null)
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete HR Record"
        message={`Are you sure you want to delete ${selected?.name || 'this HR record'}?`}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={onDelete}
      />
    </section>
  )
}

export default CompanyAdminHRPage
