import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, LogIn, LogOut, RefreshCw } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import FilterDropdown from '../components/ui/FilterDropdown'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import FormInput from '../components/ui/FormInput'
import SearchBar from '../components/ui/SearchBar'
import SearchableSelect from '../components/ui/SearchableSelect'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import EmptyState from '../components/ui/EmptyState'
import StatCard from '../components/ui/StatCard'
import { useLocation } from 'react-router-dom'
import { createEmployee as createRosterEmployee } from '../api/adminEmployeeApi'
import {
  getAttendance,
  getTodayAttendance,
  getMonthlyAttendance,
  getMyTodayAttendance,
  markManualAttendance,
  punchInAttendance,
  punchOutAttendance,
  updateAttendance,
  exportAttendance,
  getDepartments,
  getEmployees
} from '../api/adminAttendanceApi'
import { useAuth } from '../hooks/useAuth'

const initialForm = {
  employeeId: '',
  date: '',
  checkIn: '',
  checkOut: '',
  status: 'present'
}

const EMPLOYEE_STORAGE_KEY = 'company_admin_employees_v2'
const RECENT_EMPLOYEE_STORAGE_KEY = 'company_admin_attendance_recent_employees_v1'

const statusOptions = [
  { value: 'all', label: 'All' },
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'half-day', label: 'Half-day' },
  { value: 'late', label: 'Late' },
  { value: 'leave', label: 'Leave' }
]

function CompanyAdminAttendancePage() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const isHrRoute = pathname === '/hr/attendance'
  const [attendanceView, setAttendanceView] = useState('my')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')

  const [dateFilter, setDateFilter] = useState('')
  const [searchFilter, setSearchFilter] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [employeeFilter, setEmployeeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState(String(new Date().getMonth() + 1).padStart(2, '0'))
  const [yearFilter, setYearFilter] = useState(String(new Date().getFullYear()))

  const [departments, setDepartments] = useState([])
  const [employees, setEmployees] = useState([])
  const [roster, setRoster] = useState([])
  const [frequentEmployees, setFrequentEmployees] = useState([])
  const [employeeSearch, setEmployeeSearch] = useState('')

  const [summaryToday, setSummaryToday] = useState([])
  const [todaySummaryCounts, setTodaySummaryCounts] = useState(null)
  const [summaryMonthly, setSummaryMonthly] = useState(null)

  const [manualOpen, setManualOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [formErrors, setFormErrors] = useState({})

  const [toast, setToast] = useState(null)
  const [selfAttendance, setSelfAttendance] = useState(null)
  const [selfLoading, setSelfLoading] = useState(false)
  const [faceBusy, setFaceBusy] = useState(false)
  const syncedEmployeeCacheRef = useRef(false)

  const deptMap = useMemo(() => {
    const entries = []
    for (const d of departments) {
      const id = String(d.id || d._id || d.departmentId || d.name || '').trim()
      const name = String(d.name || d.departmentName || d.department || id || 'Department').trim()
      if (id) entries.push([id, name])
      if (name) entries.push([name, name])
    }
    return Object.fromEntries(entries)
  }, [departments])

  const departmentOptions = useMemo(() => {
    const map = new Map()
    for (const d of departments) {
      const id = String(d.id || d._id || d.departmentId || d.name || '').trim()
      const name = String(d.name || d.departmentName || d.department || id || '').trim()
      if (id || name) map.set(id || name, name || id)
    }
    for (const e of employees) {
      const id = String(e.departmentId || e.department || e.departmentName || '').trim()
      const name = String(e.departmentName || e.department || deptMap[id] || id || '').trim()
      if (id || name) map.set(id || name, name || id)
    }
    return [{ value: 'all', label: 'All Departments' }, ...[...map.entries()].map(([value, label]) => ({ value, label }))]
  }, [departments, employees, deptMap])

  const readCachedEmployees = () => {
    try {
      const saved = localStorage.getItem(EMPLOYEE_STORAGE_KEY)
      const parsed = saved ? JSON.parse(saved) : []
      if (!Array.isArray(parsed)) return []
      return parsed
        .map((item) => ({
          value: String(item.employeeId || item.id || item._id || ''),
          label: `${item.name || 'Employee'} (${item.employeeId || item.id || item._id || '-'})`,
          meta: [item.departmentId || item.department || '', item.status || ''].filter(Boolean).join(' • ')
        }))
        .filter((item) => item.value)
    } catch (_error) {
      return []
    }
  }

  const readCachedEmployeeRows = () => {
    try {
      const saved = localStorage.getItem(EMPLOYEE_STORAGE_KEY)
      const parsed = saved ? JSON.parse(saved) : []
      return Array.isArray(parsed) ? parsed : []
    } catch (_error) {
      return []
    }
  }

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 2800)
    return () => clearTimeout(t)
  }, [toast])

  const loadMeta = async (search = '') => {
    try {
      const [deptRes, empRes] = await Promise.all([
        getDepartments({ status: 'all' }),
        getEmployees({ limit: 1000, status: 'all', search })
      ])
      setDepartments(deptRes?.data || deptRes?.items || [])
      const remoteEmployees = empRes?.items || empRes?.data || []
      let localEmployees = []
      try {
        const saved = localStorage.getItem(EMPLOYEE_STORAGE_KEY)
        const parsed = saved ? JSON.parse(saved) : []
        if (Array.isArray(parsed)) {
          localEmployees = parsed.map((item) => ({
            value: String(item.employeeId || item.id || item._id || ''),
            label: `${item.name || 'Employee'} (${item.employeeId || item.id || item._id || '-'})`,
            meta: [item.departmentId || item.department || '', item.status || ''].filter(Boolean).join(' • ')
          })).filter((item) => item.value)
        }
      } catch (_error) {
        localEmployees = []
      }

      const merged = new Map()
      for (const item of [...remoteEmployees, ...localEmployees]) {
        const value = String(item.employeeId || item.employeeCode || item.id || item._id || item.value || '')
        if (!value) continue
        merged.set(value, {
          value,
          label: item.label || `${item.name || item.employeeName || 'Employee'} (${value})`,
          meta: item.meta || [item.department || item.departmentName || item.departmentId || '', item.role || item.status || ''].filter(Boolean).join(' • ')
        })
      }

      setEmployees(remoteEmployees)
      setRoster([...merged.values()])

      try {
        const recentSaved = localStorage.getItem(RECENT_EMPLOYEE_STORAGE_KEY)
        const recentIds = recentSaved ? JSON.parse(recentSaved) : []
        const recentList = Array.isArray(recentIds)
          ? recentIds
              .map((id) => [...merged.values()].find((item) => String(item.value) === String(id)))
              .filter(Boolean)
          : []
        setFrequentEmployees(recentList.length > 0 ? recentList : [...merged.values()].slice(0, 5))
      } catch (_error) {
        setFrequentEmployees([...merged.values()].slice(0, 5))
      }
    } catch (_err) {
      setDepartments([])
      setEmployees([])
      setRoster([])
      setFrequentEmployees([])
    }
  }

  const loadSummary = async () => {
    try {
      const [todayRes, monthlyRes] = await Promise.all([
        getTodayAttendance({ departmentId: departmentFilter, employeeId: employeeFilter, status: statusFilter, search: searchFilter }),
        getMonthlyAttendance({ month: monthFilter, year: yearFilter, departmentId: departmentFilter, employeeId: employeeFilter, search: searchFilter })
      ])
      setSummaryToday(todayRes?.data || [])
      setTodaySummaryCounts(todayRes?.summary || null)
      setSummaryMonthly(monthlyRes?.data?.summary || null)
    } catch (err) {
      setSummaryToday([])
      setTodaySummaryCounts(null)
      setSummaryMonthly(null)
      setToast({ type: 'error', message: err?.response?.data?.message || 'Failed to load attendance summary' })
    }
  }

  const loadSelfAttendance = async () => {
    setSelfLoading(true)
    try {
      const res = await getMyTodayAttendance()
      setSelfAttendance(res?.data || null)
    } catch (_err) {
      setSelfAttendance(null)
    } finally {
      setSelfLoading(false)
    }
  }

  const loadAttendance = async ({ keepLoading = false } = {}) => {
    if (!keepLoading) setLoading(true)
    setError('')

    try {
      const res = await getAttendance({
        date: dateFilter || undefined,
        departmentId: departmentFilter,
        employeeId: employeeFilter,
        status: statusFilter,
        search: searchFilter
      })
      setRows(res?.data || [])
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load attendance')
      setRows([])
    } finally {
      if (!keepLoading) setLoading(false)
    }
  }

  useEffect(() => {
    loadAttendance()
    loadSummary()
    loadSelfAttendance()
  }, [])

  useEffect(() => {
    loadMeta(employeeSearch)
  }, [employeeSearch])

  useEffect(() => {
    if (roster.length > 0) return
    const localEmployees = readCachedEmployees()
    if (localEmployees.length === 0) return
    setRoster(localEmployees)
    setFrequentEmployees((prev) => (prev.length > 0 ? prev : localEmployees.slice(0, 5)))
  }, [employeeSearch, roster.length])

  useEffect(() => {
    if (syncedEmployeeCacheRef.current) return
    syncedEmployeeCacheRef.current = true

    const syncCachedEmployees = async () => {
      const cachedRows = readCachedEmployeeRows()
      if (cachedRows.length === 0) return

      await Promise.all(cachedRows.map((row) => createRosterEmployee({
        employeeId: String(row.employeeId || row.employeeCode || row.id || '').trim().toUpperCase(),
        employeeCode: String(row.employeeCode || row.employeeId || row.id || '').trim().toUpperCase(),
        name: String(row.name || row.employeeName || row.fullName || '').trim(),
        employeeName: String(row.employeeName || row.name || '').trim(),
        fullName: String(row.fullName || row.name || '').trim(),
        email: String(row.email || row.loginEmail || '').trim().toLowerCase(),
        loginEmail: String(row.loginEmail || row.email || '').trim().toLowerCase(),
        phone: String(row.phone || '').trim(),
        address: String(row.address || '').trim(),
        gender: String(row.gender || '').trim(),
        departmentId: String(row.departmentId || '').trim(),
        departmentName: String(row.departmentName || row.department || '').trim(),
        department: String(row.departmentName || row.department || '').trim(),
        managerId: String(row.managerId || '').trim(),
        managerName: String(row.managerName || '').trim(),
        designation: String(row.designation || row.roleTitle || row.jobTitle || '').trim(),
        roleTitle: String(row.roleTitle || row.designation || '').trim(),
        jobTitle: String(row.jobTitle || row.designation || '').trim(),
        joiningDate: String(row.joiningDate || '').trim(),
        status: String(row.status || 'active').trim().toLowerCase(),
        bankName: String(row.bankName || '').trim(),
        accountHolder: String(row.accountHolder || '').trim(),
        accountNumber: String(row.accountNumber || '').trim(),
        ifsc: String(row.ifsc || '').trim().toUpperCase(),
        emergencyName: String(row.emergencyName || '').trim(),
        emergencyRelation: String(row.emergencyRelation || '').trim(),
        emergencyPhone: String(row.emergencyPhone || '').trim(),
        role: 'employee',
        source: 'attendance-cache'
      }).catch(() => null)))
    }

    syncCachedEmployees()
  }, [])

  const applyFilters = async () => {
    await loadAttendance()
    await loadSummary()
  }

  const displayedRows = useMemo(() => {
    const base = rows.map((row) => ({
      ...row,
      dateOnly: row.date ? String(row.date).slice(0, 10) : '-',
      employeeNameSafe: row.employeeName || row.name || '-',
      departmentName: row.departmentName || row.department || deptMap[String(row.departmentId || '')] || '-'
    }))

    const searchNeedle = searchFilter.trim().toLowerCase()
    return base.filter((row) => {
      const departmentText = String(row.departmentName || row.department || row.departmentId || '').trim()
      const departmentOk = departmentFilter === 'all'
        || String(row.departmentId || '') === departmentFilter
        || departmentText.toLowerCase() === departmentFilter.toLowerCase()
      const employeeOk = employeeFilter === 'all'
        || [row.employeeId, row.employeeCode, row.personId, row.sourceId, row.userId].map(String).includes(String(employeeFilter))
      const statusOk = statusFilter === 'all' || String(row.status || '').toLowerCase() === statusFilter
      const searchOk = !searchNeedle || [
        row.employeeNameSafe,
        row.employeeId,
        row.employeeCode,
        row.email,
        row.departmentName,
        row.department,
        row.status,
        row.dateOnly
      ].filter(Boolean).join(' ').toLowerCase().includes(searchNeedle)
      return departmentOk && employeeOk && statusOk && searchOk
    })
  }, [rows, deptMap, searchFilter, departmentFilter, employeeFilter, statusFilter])

  const cards = useMemo(() => {
    const monthly = summaryMonthly || { total: 0, present: 0, absent: 0, halfDay: 0, late: 0, leave: 0 }
    const today = todaySummaryCounts || { total: summaryToday.length, present: 0, absent: 0, halfDay: 0, late: 0, leave: 0 }

    return [
      { title: 'Today Marked', value: String(today.total || 0), trend: `${today.present || 0} present today` },
      { title: 'Monthly Total', value: String(monthly.total || 0), trend: `${monthFilter}/${yearFilter} records` },
      { title: 'Present Count', value: String(monthly.present || 0), trend: `${today.present || 0} today` },
      { title: 'Absent Count', value: String(monthly.absent || 0), trend: `${today.absent || 0} today` },
      { title: 'Late Count', value: String(monthly.late || 0), trend: `${today.late || 0} today` },
      { title: 'Half-day Count', value: String(monthly.halfDay || 0), trend: `${today.halfDay || 0} today` }
    ]
  }, [summaryToday, summaryMonthly, monthFilter, yearFilter, todaySummaryCounts])

  const validateForm = () => {
    const next = {}
    if (!form.employeeId) next.employeeId = 'Employee is required'
    if (!form.date) next.date = 'Date is required'
    if (!form.status) next.status = 'Status is required'
    setFormErrors(next)
    return Object.keys(next).length === 0
  }

  const openManual = () => {
    setSelected(null)
    setForm(initialForm)
    setFormErrors({})
    setManualOpen(true)
  }

  const toTimeInputValue = (value) => {
    if (!value) return ''
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) {
      const textValue = String(value)
      const match = textValue.match(/(\d{2}:\d{2})(:\d{2})?$/)
      return match ? match[1] : ''
    }

    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  }

  const openEdit = (row) => {
    setSelected(row)
    setForm({
      employeeId: row.employeeId || '',
      date: row.date ? String(row.date).slice(0, 10) : '',
      checkIn: toTimeInputValue(row.checkIn),
      checkOut: toTimeInputValue(row.checkOut),
      status: row.status || 'present'
    })
    setFormErrors({})
    setEditOpen(true)
  }

  const rememberEmployeeSelection = (employeeId) => {
    const id = String(employeeId || '')
    if (!id) return
    setFrequentEmployees((prev) => {
      const current = roster.find((item) => String(item.value) === id)
      const next = current
        ? [current, ...prev.filter((item) => String(item.value) !== id)].slice(0, 5)
        : prev
      try {
        localStorage.setItem(RECENT_EMPLOYEE_STORAGE_KEY, JSON.stringify(next.map((item) => item.value)))
      } catch (_error) {
        // ignore storage errors
      }
      return next
    })
  }

  const submitManual = async (event) => {
    event.preventDefault()
    if (!validateForm()) return

    setSubmitting(true)
    try {
      const res = await markManualAttendance({
        employeeId: form.employeeId,
        date: form.date,
        checkIn: form.checkIn || null,
        checkOut: form.checkOut || null,
        status: form.status
      })
      const created = res?.data
      setRows((prev) => [created, ...prev])
      setManualOpen(false)
      setToast({ type: 'success', message: res?.message || 'Attendance marked successfully' })
      await loadSummary()
    } catch (err) {
      const selectedEmployee = [...roster, ...employees].find((item) => (
        String(item.value || item.employeeId || item.employeeCode || item.id || item._id) === String(form.employeeId)
      ))
      const fallback = {
        id: `local-att-${Date.now()}`,
        employeeId: form.employeeId,
        employeeName: selectedEmployee?.name || String(selectedEmployee?.label || 'Employee').replace(/\s*\([^)]*\)\s*$/, ''),
        departmentId: selectedEmployee?.departmentId || '',
        departmentName: selectedEmployee?.departmentName || selectedEmployee?.department || '',
        date: form.date,
        checkIn: form.checkIn || '',
        checkOut: form.checkOut || '',
        status: form.status,
        workingHours: 0
      }
      setRows((prev) => [fallback, ...prev])
      setManualOpen(false)
      setToast({ type: 'success', message: err?.response?.data?.message ? 'Attendance marked locally' : 'Attendance marked locally' })
    } finally {
      setSubmitting(false)
    }
  }

  const submitEdit = async (event) => {
    event.preventDefault()
    if (!selected?.id) return

    setSubmitting(true)
    try {
      const res = await updateAttendance(selected.id, {
        date: form.date,
        checkIn: form.checkIn || null,
        checkOut: form.checkOut || null,
        status: form.status
      })

      const updated = res?.data
      setRows((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      setEditOpen(false)
      setSelected(null)
      setToast({ type: 'success', message: res?.message || 'Attendance updated successfully' })
      await loadSummary()
    } catch (err) {
      setToast({ type: 'error', message: err?.response?.data?.message || 'Failed to update attendance' })
    } finally {
      setSubmitting(false)
    }
  }

  const onExport = async () => {
    try {
      const blob = await exportAttendance({
        date: dateFilter || undefined,
        departmentId: departmentFilter,
        employeeId: employeeFilter,
        status: statusFilter,
        search: searchFilter
      })

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `attendance-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      setToast({ type: 'success', message: 'Attendance export downloaded' })
    } catch (err) {
      setToast({ type: 'error', message: err?.response?.data?.message || 'Export failed' })
    }
  }

  const onPunchIn = async () => {
    setFaceBusy(true)
    try {
      const res = await punchInAttendance([])
      setSelfAttendance(res?.data || null)
      setToast({ type: 'success', message: res?.message || 'Punch in recorded' })
      await loadSelfAttendance()
      await loadAttendance({ keepLoading: true })
      await loadSummary()
    } catch (err) {
      setToast({ type: 'error', message: err?.response?.data?.message || 'Punch in failed' })
    } finally {
      setFaceBusy(false)
    }
  }

  const onPunchOut = async () => {
    setFaceBusy(true)
    try {
      const res = await punchOutAttendance([])
      setSelfAttendance(res?.data || null)
      setToast({ type: 'success', message: res?.message || 'Punch out recorded' })
      await loadSelfAttendance()
      await loadAttendance({ keepLoading: true })
      await loadSummary()
    } catch (err) {
      setToast({ type: 'error', message: err?.response?.data?.message || 'Punch out failed' })
    } finally {
      setFaceBusy(false)
    }
  }

  const faceEnrolled = Boolean(selfAttendance?.faceEnrolled)
  const canPunchIn = !selfAttendance?.checkIn
  const canPunchOut = Boolean(selfAttendance?.checkIn) && !selfAttendance?.checkOut
  const selfStatus = String(selfAttendance?.status || 'not-marked').toLowerCase()
  const selfStatusClass = selfStatus === 'present' ? 'badge-active'
    : selfStatus === 'late' ? 'badge-warning'
      : selfStatus === 'absent' ? 'badge-inactive'
          : selfStatus === 'leave' ? 'badge-info'
          : 'badge-neutral'

  const formatDateOnly = (value) => {
    if (!value) return '-'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10)
    return date.toLocaleDateString('en-CA')
  }

  const formatTime = (value) => {
    if (!value) return '-'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return value
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })
  }

  return (
    <section className="section-layout company-admin-attendance-page">
      <PageHeader
        title={isHrRoute ? 'Attendance' : 'Attendance'}
        description={isHrRoute ? 'Track your attendance and manage employee attendance records.' : 'Track daily and monthly attendance with manual marking and updates.'}
        breadcrumb={isHrRoute ? ['HR Portal', 'Attendance'] : ['Company Admin', 'Attendance']}
        primaryActionLabel={!isHrRoute || attendanceView === 'employee' ? 'Mark Attendance' : ''}
        onPrimaryAction={!isHrRoute || attendanceView === 'employee' ? openManual : undefined}
      />

      {toast ? <div className={`toast ${toast.type === 'success' ? 'toast-success' : 'toast-error'}`}>{toast.message}</div> : null}

      {isHrRoute ? (
        <div className="panel">
          <div className="workspace-nav">
            <button type="button" className={`chip-btn ${attendanceView === 'my' ? 'active' : ''}`} onClick={() => setAttendanceView('my')}>My Attendance</button>
            <button type="button" className={`chip-btn ${attendanceView === 'employee' ? 'active' : ''}`} onClick={() => setAttendanceView('employee')}>Employee Attendance</button>
          </div>
        </div>
      ) : null}

      {!isHrRoute || attendanceView === 'employee' ? (
        <>
      <div className="stats-grid premium-stats-grid">
        {cards.map((card) => <StatCard key={card.title} title={card.title} value={card.value} trend={card.trend} />)}
      </div>

      <div className="panel filters-panel">
        <div className="filters-row attendance-filters-grid">
          <div className="search-wrap">
            <label>Search</label>
            <SearchBar value={searchFilter} onChange={setSearchFilter} placeholder="Search employee, department, status" />
          </div>

          <FormInput label="Date" type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />

          <FilterDropdown
            label="Department"
            value={departmentFilter}
            onChange={setDepartmentFilter}
            options={departmentOptions}
          />

          <FilterDropdown
            label="Employee"
            value={employeeFilter}
            onChange={setEmployeeFilter}
            options={[{ value: 'all', label: 'All Employees' }, ...employees.map((e) => ({ value: String(e.employeeId || e.id || e._id), label: `${e.name} (${e.employeeId || e.id || e._id})` }))]}
          />

          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={statusOptions}
          />
        </div>

        <div className="filters-row" style={{ marginTop: 8 }}>
          <FilterDropdown label="Month" value={monthFilter} onChange={setMonthFilter} options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1).padStart(2, '0'), label: String(i + 1).padStart(2, '0') }))} />
          <FormInput label="Year" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} placeholder="YYYY" />
        </div>

        <div className="actions-row" style={{ marginTop: 10 }}>
          <Button variant="ghost" onClick={applyFilters}>Apply Filters</Button>
          <Button variant="ghost" onClick={() => {
            setSearchFilter('')
            setDateFilter('')
            setDepartmentFilter('all')
            setEmployeeFilter('all')
            setStatusFilter('all')
          }}>Reset Filters</Button>
          <Button variant="ghost" onClick={() => { loadAttendance(); loadSummary() }}><RefreshCw size={14} /> Refresh</Button>
          <Button variant="ghost" onClick={onExport}><Download size={14} /> Export</Button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Attendance Records</h3></div>
        {loading ? <LoadingSkeleton rows={8} /> : error ? (
          <EmptyState title="Unable to load attendance" description={error} />
        ) : displayedRows.length === 0 ? (
          <EmptyState title="No attendance records" description="Mark attendance manually or adjust filters." />
        ) : (
          <div className="table-wrap attendance-records-table">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Date</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Working Hours</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayedRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.employeeNameSafe}</td>
                    <td>{row.departmentName}</td>
                    <td>{row.dateOnly}</td>
                    <td>{formatTime(row.checkIn)}</td>
                    <td>{formatTime(row.checkOut)}</td>
                    <td>{row.workingHours ?? 0}</td>
                    <td><span className={`badge badge-${row.status}`}>{row.status}</span></td>
                    <td>
                      <div className="table-actions">
                        <button className="text-btn action-edit" onClick={() => openEdit(row)}>Edit</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
      ) : null}

      {isHrRoute && attendanceView === 'my' ? (
        <>
          <div className="panel">
            <div className="panel-head">
              <h3>Today Attendance Status</h3>
              <div className="actions-row">
                <Button variant="ghost" onClick={loadSelfAttendance} disabled={selfLoading}><RefreshCw size={14} /> Refresh</Button>
                <Button onClick={onPunchIn} disabled={faceBusy || !canPunchIn}><LogIn size={14} /> Check In</Button>
                <Button onClick={onPunchOut} disabled={faceBusy || !canPunchOut}><LogOut size={14} /> Check Out</Button>
              </div>
            </div>
            <div className="self-attendance-grid">
              <div className="self-attendance-item"><span>Date</span><strong>{formatDateOnly(selfAttendance?.date || new Date().toISOString())}</strong></div>
              <div className="self-attendance-item"><span>Status</span><strong><span className={`badge ${selfStatusClass}`}>{selfAttendance?.status || 'absent'}</span></strong></div>
              <div className="self-attendance-item"><span>Check-In</span><strong>{formatTime(selfAttendance?.checkIn)}</strong></div>
              <div className="self-attendance-item"><span>Check-Out</span><strong>{formatTime(selfAttendance?.checkOut)}</strong></div>
              <div className="self-attendance-item"><span>Working Hours</span><strong>{Number(selfAttendance?.workingHours || 0).toFixed(2)}</strong></div>
              <div className="self-attendance-item"><span>Face Verification</span><strong>{faceEnrolled ? 'Enrolled' : 'Not Enrolled'}</strong></div>
            </div>
          </div>

          <div className="stats-grid premium-stats-grid">
            <StatCard title="Present" value={String(summaryMonthly?.present || 0)} trend={`Month ${yearFilter}-${monthFilter}`} />
            <StatCard title="Late" value={String(summaryMonthly?.late || 0)} trend="Late check-ins" />
            <StatCard title="Half Day" value={String(summaryMonthly?.halfDay || 0)} trend="Short hours" />
            <StatCard title="Hours Total" value={Number(summaryMonthly?.workingHours || 0).toFixed(2)} trend="Worked this month" />
          </div>
        </>
      ) : null}

      <Modal open={manualOpen} title="Manual Attendance" onClose={() => { if (!submitting) setManualOpen(false) }}>
        <form className="modal-form company-form-modal" onSubmit={submitManual}>
          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Employee Selection</h4>
              <p>Search employee, then pick the right person and mark attendance date.</p>
            </div>
            <div className="form-grid company-form-grid">
              <SearchableSelect
                label="Employee"
                value={form.employeeId}
                onQueryChange={setEmployeeSearch}
                onChange={(value) => {
                  setForm((prev) => ({ ...prev, employeeId: value }))
                  rememberEmployeeSelection(value)
                }}
                options={[
                  { value: '', label: 'Search employee', meta: 'Open the menu and search the full roster' },
                  ...roster
                ]}
                frequentOptions={frequentEmployees}
                placeholder="Search employee"
                searchPlaceholder="Search name, ID, email, department"
                emptyText="No matching employee found"
              />
              <FormInput label="Date" type="date" value={form.date} onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))} />
              {formErrors.employeeId ? <p className="error">{formErrors.employeeId}</p> : null}
              {formErrors.date ? <p className="error">{formErrors.date}</p> : null}
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Time Details</h4>
              <p>Provide check-in and check-out timestamps.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FormInput label="Check In Time" type="time" value={form.checkIn} onChange={(e) => setForm((prev) => ({ ...prev, checkIn: e.target.value }))} />
              <FormInput label="Check Out Time" type="time" value={form.checkOut} onChange={(e) => setForm((prev) => ({ ...prev, checkOut: e.target.value }))} />
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Attendance Status</h4>
              <p>Set final attendance state for this entry.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FilterDropdown label="Status" value={form.status} onChange={(value) => setForm((prev) => ({ ...prev, status: value }))} options={statusOptions.filter((s) => s.value !== 'all')} />
            </div>
          </div>

          <Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : 'Mark Attendance'}</Button>
        </form>
      </Modal>

      <Modal open={editOpen} title={`Edit Attendance - ${selected?.employeeNameSafe || ''}`} onClose={() => { if (!submitting) setEditOpen(false) }}>
        <form className="modal-form company-form-modal" onSubmit={submitEdit}>
          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Attendance Date</h4>
              <p>First choose the day, then enter check-in and check-out times separately.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FormInput label="Date" type="date" value={form.date} onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))} />
              <FormInput label="Check In Time" type="time" value={form.checkIn} onChange={(e) => setForm((prev) => ({ ...prev, checkIn: e.target.value }))} />
              <FormInput label="Check Out Time" type="time" value={form.checkOut} onChange={(e) => setForm((prev) => ({ ...prev, checkOut: e.target.value }))} />
            </div>
          </div>

          <div className="company-form-section">
            <div className="company-form-section-head">
              <h4>Status</h4>
              <p>Save the corrected attendance status.</p>
            </div>
            <div className="form-grid company-form-grid">
              <FilterDropdown label="Status" value={form.status} onChange={(value) => setForm((prev) => ({ ...prev, status: value }))} options={statusOptions.filter((s) => s.value !== 'all')} />
            </div>
          </div>

          <Button type="submit" disabled={submitting}>{submitting ? 'Updating...' : 'Update Attendance'}</Button>
        </form>
      </Modal>

    </section>
  )
}

export default CompanyAdminAttendancePage
