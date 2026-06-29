import mongoose from 'mongoose'
import { User } from '../../models/user.model.js'

const EMPLOYEE_COLLECTION = 'employees'
const DEPARTMENT_COLLECTION = 'departments'
const ATTENDANCE_COLLECTIONS = ['attendance', 'attendances']
const LEAVE_COLLECTIONS = ['leaves', 'employeeLeaves', 'employee_leaves']
const PAYROLL_COLLECTIONS = ['payroll', 'payrolls']

const createError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode })
const normalizeText = (value = '') => String(value || '').trim()
const normalizeLower = (value = '') => normalizeText(value).toLowerCase()

const toObjectId = (value) => {
  const id = normalizeText(value)
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null
}

const toPlainId = (value) => String(value || '')

const safeDate = (value) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const endOfDay = (value) => {
  const date = safeDate(value)
  if (!date) return null
  const copy = new Date(date)
  copy.setHours(23, 59, 59, 999)
  return copy
}

const dateOnly = (value) => {
  const date = safeDate(value)
  return date ? date.toISOString().slice(0, 10) : ''
}

const parseDateRange = (query = {}) => {
  const now = new Date()
  const fromDate = query.dateFrom ? safeDate(`${query.dateFrom}T00:00:00.000Z`) : null
  const toDate = query.dateTo ? safeDate(`${query.dateTo}T23:59:59.999Z`) : null

  if (query.dateFrom && !fromDate) throw createError('Invalid dateFrom value', 400)
  if (query.dateTo && !toDate) throw createError('Invalid dateTo value', 400)
  if (fromDate && fromDate > endOfDay(now)) throw createError('Date From cannot be in the future', 400)
  if (toDate && toDate > endOfDay(now)) throw createError('Date To cannot be in the future', 400)
  if (fromDate && toDate && fromDate > toDate) throw createError('Date To cannot be before Date From', 400)

  return { fromDate, toDate }
}

const isWithinRange = (value, fromDate, toDate) => {
  const date = safeDate(value)
  if (!date) return !(fromDate || toDate)
  if (fromDate && date < fromDate) return false
  if (toDate && date > toDate) return false
  return true
}

const normalizeStatusFilter = (value = '') => {
  const status = normalizeLower(value)
  return status && status !== 'all' ? status : ''
}

const statusSets = {
  employees: new Set(['active', 'inactive', 'suspended']),
  departments: new Set(['active', 'inactive', 'suspended']),
  attendance: new Set(['present', 'absent', 'late', 'half-day', 'half_day', 'work_from_home', 'wfh', 'holiday', 'missed', 'leave', 'on_leave']),
  leaves: new Set(['pending', 'approved', 'rejected', 'cancelled']),
  payroll: new Set(['generated', 'paid', 'pending', 'processed'])
}

const normalizeStatusForReport = (value = '', reportType = '') => {
  const status = normalizeStatusFilter(value)
  if (!status) return ''
  const validStatuses = statusSets[reportType]
  return validStatuses?.has(status) ? status : ''
}

const companyUserFilter = (companyId) => ({
  $or: [
    { companyId },
    { companyIds: companyId }
  ]
})

const fetchFirstExistingCollection = async (tenantDb, names = []) => {
  for (const name of names) {
    try {
      const docs = await tenantDb.collection(name).find({}).toArray()
      if (docs.length > 0) return { name, docs }
      const exists = await tenantDb.listCollections({ name }).hasNext()
      if (exists) return { name, docs: [] }
    } catch (_error) {
      // ignore missing tenant collections
    }
  }

  return { name: names[0] || '', docs: [] }
}

const loadEmployees = async (tenantDb) => {
  try {
    return await tenantDb.collection(EMPLOYEE_COLLECTION).find({}).toArray()
  } catch (_error) {
    return []
  }
}

const loadDepartments = async (tenantDb) => {
  try {
    return await tenantDb.collection(DEPARTMENT_COLLECTION).find({}).toArray()
  } catch (_error) {
    return []
  }
}

const buildEmployeeAliasMap = (employees = []) => {
  const map = new Map()

  for (const employee of employees) {
    const item = {
      id: toPlainId(employee._id),
      employeeId: normalizeText(employee.employeeId || employee.employeeCode || employee._id),
      employeeCode: normalizeText(employee.employeeCode || employee.employeeId || employee._id),
      name: normalizeText(employee.name || employee.fullName || employee.employeeName || '-'),
      email: normalizeLower(employee.email || employee.loginEmail),
      departmentId: normalizeText(employee.departmentId || ''),
      departmentName: normalizeText(employee.departmentName || employee.department || ''),
      department: normalizeText(employee.department || employee.departmentName || ''),
      departmentCode: normalizeText(employee.departmentCode || ''),
      departmentTitle: normalizeText(employee.departmentTitle || employee.departmentName || employee.department || ''),
      status: normalizeLower(employee.status || 'active'),
      joiningDate: employee.joiningDate || employee.createdAt || null
    }

    ;[
      item.id,
      item.employeeId,
      item.employeeCode,
      item.email
    ].map(normalizeLower).filter(Boolean).forEach((alias) => map.set(alias, item))
  }

  return map
}

const resolveEmployee = (employeeMap, row = {}) => {
  const aliases = [
    row.employeeId,
    row.employeeCode,
    row.personId,
    row.sourceId,
    row.userId,
    row.email,
    row.employeeEmail
  ].map(normalizeLower).filter(Boolean)

  for (const alias of aliases) {
    if (employeeMap.has(alias)) return employeeMap.get(alias)
  }

  return null
}

const matchesEmployeeFilter = (row = {}, employeeFilter = '') => {
  if (!employeeFilter) return true
  const aliases = [
    row.employeeId,
    row.employeeCode,
    row.personId,
    row.sourceId,
    row.userId,
    row.email,
    row.employeeEmail
  ].map(normalizeLower)
  return aliases.includes(employeeFilter)
}

const mapEmployeeRow = (employee = {}) => ({
  id: toPlainId(employee._id),
  _id: toPlainId(employee._id),
  employeeId: normalizeText(employee.employeeId || employee.employeeCode || employee._id),
  employeeCode: normalizeText(employee.employeeCode || employee.employeeId || employee._id),
  name: normalizeText(employee.name || employee.fullName || employee.employeeName || '-'),
  email: normalizeLower(employee.email || employee.loginEmail),
  status: normalizeLower(employee.status || 'active'),
  departmentId: normalizeText(employee.departmentId || ''),
  departmentName: normalizeText(employee.departmentName || employee.department || ''),
  department: normalizeText(employee.department || employee.departmentName || ''),
  departmentCode: normalizeText(employee.departmentCode || ''),
  departmentTitle: normalizeText(employee.departmentTitle || employee.departmentName || employee.department || ''),
  designation: normalizeText(employee.designation || employee.roleTitle || employee.jobTitle || ''),
  joiningDate: employee.joiningDate || employee.createdAt || null
})

const mapAttendanceRow = (row = {}, employee = null) => ({
  id: toPlainId(row._id),
  _id: toPlainId(row._id),
  employeeId: normalizeText(row.employeeCode || row.employeeId || employee?.employeeId || row.sourceId || row.personId),
  employeeName: normalizeText(row.name || employee?.name || '-'),
  departmentId: normalizeText(row.departmentId || employee?.departmentId || ''),
  departmentName: normalizeText(row.department || employee?.departmentName || ''),
  department: normalizeText(row.department || row.departmentName || employee?.department || employee?.departmentName || ''),
  departmentCode: normalizeText(row.departmentCode || employee?.departmentCode || ''),
  departmentTitle: normalizeText(row.departmentTitle || row.departmentName || row.department || employee?.departmentTitle || employee?.departmentName || ''),
  status: normalizeLower(row.status || 'present'),
  date: row.date || row.attendanceDate || row.createdAt || null,
  workingHours: Number(row.workingHours || 0)
})

const mapLeaveRow = (row = {}, employee = null) => ({
  id: toPlainId(row._id),
  _id: toPlainId(row._id),
  employeeId: normalizeText(row.employeeId || row.employeeCode || employee?.employeeId || row.personId || row.sourceId),
  employeeName: normalizeText(row.employeeName || employee?.name || '-'),
  departmentId: normalizeText(row.departmentId || employee?.departmentId || ''),
  departmentName: normalizeText(row.departmentName || row.department || employee?.departmentName || ''),
  department: normalizeText(row.department || row.departmentName || employee?.department || employee?.departmentName || ''),
  departmentCode: normalizeText(row.departmentCode || employee?.departmentCode || ''),
  departmentTitle: normalizeText(row.departmentTitle || row.departmentName || row.department || employee?.departmentTitle || employee?.departmentName || ''),
  leaveType: normalizeText(row.leaveType || row.type || ''),
  startDate: row.startDate || row.fromDate || row.date || null,
  endDate: row.endDate || row.toDate || row.startDate || row.fromDate || row.date || null,
  totalDays: Number(row.totalDays || 0),
  status: normalizeLower(row.status || 'pending')
})

const mapPayrollRow = (row = {}, employee = null) => ({
  id: toPlainId(row._id),
  _id: toPlainId(row._id),
  employeeId: normalizeText(row.employeeId || row.employeeCode || employee?.employeeId || row.personId || row.sourceId),
  employeeName: normalizeText(row.employeeName || row.name || employee?.name || '-'),
  departmentId: normalizeText(row.departmentId || employee?.departmentId || ''),
  departmentName: normalizeText(row.departmentName || row.department || employee?.departmentName || ''),
  department: normalizeText(row.department || row.departmentName || employee?.department || employee?.departmentName || ''),
  departmentCode: normalizeText(row.departmentCode || employee?.departmentCode || ''),
  departmentTitle: normalizeText(row.departmentTitle || row.departmentName || row.department || employee?.departmentTitle || employee?.departmentName || ''),
  month: normalizeText(row.month || '').padStart(2, '0'),
  year: Number(row.year || 0),
  basicSalary: Number(row.basicSalary || 0),
  grossSalary: Number(row.grossSalary || row.totalSalary || 0),
  deductions: Number(row.deductions || row.totalDeductions || 0),
  netSalary: Number(row.netSalary || row.total || row.amount || 0),
  status: normalizeLower(row.status || 'generated'),
  createdAt: row.createdAt || row.updatedAt || null
})

const mapDepartmentRow = (department = {}, employeeCount = 0) => ({
  id: toPlainId(department._id || department.id || department.departmentId || department.code || department.name),
  _id: toPlainId(department._id || department.id || department.departmentId || department.code || department.name),
  name: normalizeText(department.name || department.department || department.title || ''),
  code: normalizeText(department.code || ''),
  status: normalizeLower(department.status || 'active'),
  employeeCount: Number(employeeCount || 0),
  createdAt: department.createdAt || null
})

const departmentAliases = (department = {}) => ([
  department._id,
  department.id,
  department.code,
  department.name,
  department.title,
  department.department,
  department.departmentName,
  department.departmentTitle,
  department.departmentCode
].map(normalizeLower).filter(Boolean))

const employeeDepartmentAliases = (employee = {}) => ([
  employee.departmentId,
  employee.department,
  employee.departmentName,
  employee.departmentTitle,
  employee.departmentCode
].map(normalizeLower).filter(Boolean))

const buildDepartmentCode = (value = '') => normalizeText(value).toUpperCase().replace(/\s+/g, '_').replace(/[^A-Z0-9_-]/g, '')

const buildEmployeeDepartmentRow = (employee = {}) => {
  const departmentId = normalizeText(employee.departmentId)
  const name = normalizeText(
    employee.departmentName ||
    employee.department ||
    employee.departmentTitle ||
    employee.departmentCode ||
    departmentId
  )
  const code = normalizeText(employee.departmentCode || buildDepartmentCode(name))
  const id = departmentId || code || name

  if (!id || !name) return null

  return {
    id,
    _id: id,
    name,
    code,
    departmentId,
    department: name,
    departmentName: name,
    departmentTitle: normalizeText(employee.departmentTitle || name),
    departmentCode: code,
    status: 'active',
    createdAt: employee.createdAt || null
  }
}

const mergeDepartmentSources = (departmentDocs = [], employees = []) => {
  const merged = []
  const seenAliases = new Set()

  const addDepartment = (department = {}) => {
    const aliases = departmentAliases(department)
    if (aliases.length === 0) return
    if (aliases.some((alias) => seenAliases.has(alias))) return

    merged.push(department)
    aliases.forEach((alias) => seenAliases.add(alias))
  }

  departmentDocs.forEach(addDepartment)
  if (merged.length === 0) {
    employees.map(buildEmployeeDepartmentRow).filter(Boolean).forEach(addDepartment)
  }

  return merged
}

const buildDepartmentIndex = (departments = []) => {
  const index = new Map()

  for (const department of departments) {
    const id = toPlainId(department._id || department.id)
    if (!id) continue

    for (const alias of departmentAliases(department)) {
      index.set(alias, id)
    }
  }

  return index
}

const getSelectedDepartmentAliases = (departmentId = '', departments = []) => {
  const selected = normalizeLower(departmentId)
  if (!selected || selected === 'all') return null

  const department = departments.find((item) => departmentAliases(item).includes(selected))
  const aliases = new Set([selected])
  if (department) {
    departmentAliases(department).forEach((alias) => aliases.add(alias))
  }

  return aliases
}

const matchesDepartmentFilter = (row = {}, selectedAliases = null) => {
  if (!selectedAliases) return true
  const aliases = [
    row.departmentId,
    row.department,
    row.departmentName,
    row.departmentTitle,
    row.departmentCode
  ].map(normalizeLower).filter(Boolean)

  return aliases.some((alias) => selectedAliases.has(alias))
}

const departmentEmployeeCounts = (employees = []) => {
  const counts = new Map()

  for (const employee of employees) {
    const aliases = [
      normalizeText(employee.departmentId),
      normalizeText(employee.departmentName)
    ].filter(Boolean)

    for (const alias of aliases) {
      counts.set(alias, (counts.get(alias) || 0) + 1)
    }
  }

  return counts
}

const departmentEmployeeCountsFromDepartments = (employees = [], departments = []) => {
  const index = buildDepartmentIndex(departments)
  const counts = new Map(departments.map((department) => [toPlainId(department._id || department.id), 0]))

  for (const employee of employees) {
    const matchedIds = new Set()
    for (const alias of employeeDepartmentAliases(employee)) {
      const departmentId = index.get(alias)
      if (departmentId) matchedIds.add(departmentId)
    }

    for (const departmentId of matchedIds) {
      counts.set(departmentId, (counts.get(departmentId) || 0) + 1)
    }
  }

  return counts
}

const filterEmployees = (employees = [], query = {}, departments = []) => {
  const status = normalizeStatusForReport(query.status, 'employees')
  const selectedDepartmentAliases = getSelectedDepartmentAliases(query.departmentId, departments)
  const { fromDate, toDate } = parseDateRange(query)

  return employees
    .map(mapEmployeeRow)
    .filter((row) => {
      if (status && row.status !== status) return false
      if (!matchesDepartmentFilter(row, selectedDepartmentAliases)) return false
      if (!isWithinRange(row.joiningDate, fromDate, toDate)) return false
      return true
    })
}

const filterAttendance = (rows = [], employeeMap, query = {}, departments = []) => {
  const status = normalizeStatusForReport(query.status, 'attendance')
  const selectedDepartmentAliases = getSelectedDepartmentAliases(query.departmentId, departments)
  const employeeFilter = normalizeLower(query.employeeId)
  const { fromDate, toDate } = parseDateRange(query)

  return rows
    .map((row) => mapAttendanceRow(row, resolveEmployee(employeeMap, row)))
    .filter((row) => {
      if (status && row.status !== status) return false
      if (!matchesDepartmentFilter(row, selectedDepartmentAliases)) return false
      if (employeeFilter && !matchesEmployeeFilter(row, employeeFilter)) return false
      if (!isWithinRange(row.date, fromDate, toDate)) return false
      return true
    })
}

const filterLeaves = (rows = [], employeeMap, query = {}, departments = []) => {
  const status = normalizeStatusForReport(query.status, 'leaves')
  const selectedDepartmentAliases = getSelectedDepartmentAliases(query.departmentId, departments)
  const employeeFilter = normalizeLower(query.employeeId)
  const { fromDate, toDate } = parseDateRange(query)

  return rows
    .map((row) => mapLeaveRow(row, resolveEmployee(employeeMap, row)))
    .filter((row) => {
      if (status && row.status !== status) return false
      if (!matchesDepartmentFilter(row, selectedDepartmentAliases)) return false
      if (employeeFilter && !matchesEmployeeFilter(row, employeeFilter)) return false
      if (!isWithinRange(row.startDate, fromDate, toDate) && !isWithinRange(row.endDate, fromDate, toDate)) return false
      return true
    })
}

const filterPayroll = (rows = [], employeeMap, query = {}, departments = []) => {
  const status = normalizeStatusForReport(query.status, 'payroll')
  const selectedDepartmentAliases = getSelectedDepartmentAliases(query.departmentId, departments)
  const employeeFilter = normalizeLower(query.employeeId)
  const { fromDate, toDate } = parseDateRange(query)

  return rows
    .map((row) => mapPayrollRow(row, resolveEmployee(employeeMap, row)))
    .filter((row) => {
      if (status && row.status !== status) return false
      if (!matchesDepartmentFilter(row, selectedDepartmentAliases)) return false
      if (employeeFilter && !matchesEmployeeFilter(row, employeeFilter)) return false
      const payrollDate = row.createdAt || (row.year && row.month ? new Date(`${row.year}-${row.month}-01T00:00:00.000Z`) : null)
      if (!isWithinRange(payrollDate, fromDate, toDate)) return false
      return true
    })
}

const filterDepartments = (departments = [], employeeCounts, query = {}) => {
  const status = normalizeStatusForReport(query.status, 'departments')

  return departments
    .map((department) => {
      const id = normalizeText(department._id || department.id || department.departmentId || department.code || department.name)
      const name = normalizeText(department.name || department.department || department.title || '')
      return mapDepartmentRow(department, employeeCounts.get(id) || employeeCounts.get(name) || 0)
    })
    .filter((row) => {
      if (status && row.status !== status) return false
      return true
    })
}

export const getCompanyReportSummary = async ({ tenantDb, company }, query = {}) => {
  const companyObjectId = toObjectId(company?._id)
  if (!companyObjectId) throw createError('Invalid company context', 400)

  const [employeeDocs, departmentDocs, attendanceSet, leaveSet, payrollSet, users] = await Promise.all([
    loadEmployees(tenantDb),
    loadDepartments(tenantDb),
    fetchFirstExistingCollection(tenantDb, ATTENDANCE_COLLECTIONS),
    fetchFirstExistingCollection(tenantDb, LEAVE_COLLECTIONS),
    fetchFirstExistingCollection(tenantDb, PAYROLL_COLLECTIONS),
    User.find(companyUserFilter(companyObjectId)).select({ role: 1 }).lean()
  ])

  const reportDepartments = mergeDepartmentSources(departmentDocs, employeeDocs)
  const employeeMap = buildEmployeeAliasMap(employeeDocs)
  const employees = filterEmployees(employeeDocs, query, reportDepartments)
  const attendance = filterAttendance(attendanceSet.docs, employeeMap, query, reportDepartments)
  const leaves = filterLeaves(leaveSet.docs, employeeMap, query, reportDepartments)
  const payroll = filterPayroll(payrollSet.docs, employeeMap, query, reportDepartments)
  const departments = filterDepartments(reportDepartments, departmentEmployeeCountsFromDepartments(employeeDocs.map(mapEmployeeRow), reportDepartments), query)

  return {
    data: {
      employees: employees.length,
      managers: users.filter((user) => normalizeLower(user.role) === 'manager').length,
      hrUsers: users.filter((user) => normalizeLower(user.role) === 'hr').length,
      departments: departments.length,
      attendance: {
        total: attendance.length,
        present: attendance.filter((row) => ['present', 'work_from_home', 'wfh'].includes(row.status)).length,
        absent: attendance.filter((row) => ['absent', 'holiday', 'missed', 'leave', 'on_leave'].includes(row.status)).length,
        late: attendance.filter((row) => row.status === 'late').length
      },
      leaves: {
        total: leaves.length,
        pending: leaves.filter((row) => row.status === 'pending').length,
        approved: leaves.filter((row) => row.status === 'approved').length,
        rejected: leaves.filter((row) => row.status === 'rejected').length
      },
      payroll: {
        total: payroll.length,
        paid: payroll.filter((row) => row.status === 'paid').length,
        netPayout: payroll.reduce((sum, row) => sum + Number(row.netSalary || 0), 0)
      }
    }
  }
}

export const getEmployeesReport = async ({ tenantDb }, query = {}) => {
  const [employeeDocs, departmentDocs] = await Promise.all([loadEmployees(tenantDb), loadDepartments(tenantDb)])
  const departments = mergeDepartmentSources(departmentDocs, employeeDocs)
  const employees = filterEmployees(employeeDocs, query, departments)
  return { data: { records: employees } }
}

export const getAttendanceReport = async ({ tenantDb }, query = {}) => {
  const [employeeDocs, departmentDocs] = await Promise.all([loadEmployees(tenantDb), loadDepartments(tenantDb)])
  const departments = mergeDepartmentSources(departmentDocs, employeeDocs)
  const employeeMap = buildEmployeeAliasMap(employeeDocs)
  const attendanceSet = await fetchFirstExistingCollection(tenantDb, ATTENDANCE_COLLECTIONS)
  return { data: { records: filterAttendance(attendanceSet.docs, employeeMap, query, departments) } }
}

export const getLeavesReport = async ({ tenantDb }, query = {}) => {
  const [employeeDocs, departmentDocs] = await Promise.all([loadEmployees(tenantDb), loadDepartments(tenantDb)])
  const departments = mergeDepartmentSources(departmentDocs, employeeDocs)
  const employeeMap = buildEmployeeAliasMap(employeeDocs)
  const leaveSet = await fetchFirstExistingCollection(tenantDb, LEAVE_COLLECTIONS)
  return { data: { records: filterLeaves(leaveSet.docs, employeeMap, query, departments) } }
}

export const getPayrollReport = async ({ tenantDb }, query = {}) => {
  const [employeeDocs, departmentDocs] = await Promise.all([loadEmployees(tenantDb), loadDepartments(tenantDb)])
  const departments = mergeDepartmentSources(departmentDocs, employeeDocs)
  const employeeMap = buildEmployeeAliasMap(employeeDocs)
  const payrollSet = await fetchFirstExistingCollection(tenantDb, PAYROLL_COLLECTIONS)
  return { data: { records: filterPayroll(payrollSet.docs, employeeMap, query, departments) } }
}

export const getDepartmentsReport = async ({ tenantDb }, query = {}) => {
  const employeeDocs = await loadEmployees(tenantDb)
  const departmentDocs = await loadDepartments(tenantDb)
  const departments = mergeDepartmentSources(departmentDocs, employeeDocs)
  const records = filterDepartments(departments, departmentEmployeeCountsFromDepartments(employeeDocs.map(mapEmployeeRow), departments), query)
  return { data: { records } }
}
