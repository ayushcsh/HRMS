import mongoose from 'mongoose'
import { Admin } from '../../models/admin.model.js'
import { AuditLog } from '../../models/auditLog.model.js'
import { Company } from '../../models/company.model.js'
import { DashboardWidget } from '../../models/dashboardWidget.model.js'
import { Invoice } from '../../models/invoice.model.js'
import { Payment } from '../../models/payment.model.js'
import { PlatformOverviewItem } from '../../models/platformOverviewItem.model.js'
import { RevenueAnalyticsRecord } from '../../models/revenueAnalytics.model.js'
import { Subscription } from '../../models/subscription.model.js'
import { User } from '../../models/user.model.js'
import { getTenantConnectionForCompany } from '../../config/tenantDb.js'

const ACTIVE_PAYMENT_STATUSES = ['completed', 'paid', 'success']
const PEOPLE_ROLES = ['admin', 'hr', 'manager', 'employee']

const toId = (value) => {
  if (!value) return ''
  if (value._id) return String(value._id)
  return String(value)
}

const toObjectId = (value) => {
  const id = toId(value)
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null
}

const toPlain = (doc) => {
  if (!doc) return null
  const item = typeof doc.toObject === 'function' ? doc.toObject() : doc
  return { ...item, id: toId(item._id), _id: toId(item._id) }
}

const escapeRegex = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const normalizeText = (value = '') => String(value || '').trim().toLowerCase()
const lowerStatus = (value = '') => normalizeText(value || 'active')
const numberValue = (value, fallback = 0) => {
  const next = Number(value)
  return Number.isFinite(next) ? next : fallback
}

const safeDate = (value, fallback = new Date()) => {
  const date = new Date(value || fallback)
  return Number.isNaN(date.getTime()) ? new Date(fallback) : date
}

const dateKey = (value = new Date()) => safeDate(value).toISOString().slice(0, 10)
const monthKey = (value = new Date()) => {
  const date = safeDate(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

const monthLabel = (key = monthKey()) => {
  const [year, month] = String(key).split('-').map(Number)
  const date = new Date(year || new Date().getFullYear(), (month || 1) - 1, 1)
  return date.toLocaleString('en-US', { month: 'short', year: 'numeric' })
}

const currentMonthLabel = () => new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })
const addDays = (date, amount) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount)
const addMonths = (date, amount) => new Date(date.getFullYear(), date.getMonth() + amount, 1)
const startOfDay = (date = new Date()) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const endOfDay = (date = new Date()) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999)
const startOfMonth = (date = new Date()) => new Date(date.getFullYear(), date.getMonth(), 1)
const endOfMonth = (date = new Date()) => new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999)

const buildPagination = ({ page = 1, limit = 10, total = 0 } = {}) => ({
  page: Math.max(1, Number(page) || 1),
  limit: Math.max(1, Number(limit) || 10),
  total,
  totalPages: Math.max(1, Math.ceil(total / Math.max(1, Number(limit) || 10)))
})

const slicePage = (items = [], { page = 1, limit = 10 } = {}) => {
  const pagination = buildPagination({ page, limit, total: items.length })
  const start = (pagination.page - 1) * pagination.limit
  return {
    items: items.slice(start, start + pagination.limit),
    pagination
  }
}

const makeTextMatcher = (search = '') => {
  const text = normalizeText(search)
  if (!text) return () => true
  return (item = {}) => JSON.stringify(item).toLowerCase().includes(text)
}

const isPresentStatus = (value = '') => ['present', 'late', 'half-day', 'half_day', 'work_from_home', 'wfh'].includes(lowerStatus(value))
const isAbsentStatus = (value = '') => ['absent', 'leave', 'on_leave', 'holiday'].includes(lowerStatus(value))
const isPendingStatus = (value = '') => ['pending', 'open', 'in_progress', 'submitted'].includes(lowerStatus(value))
const isApprovedStatus = (value = '') => ['approved', 'accepted'].includes(lowerStatus(value))
const isRejectedStatus = (value = '') => ['rejected', 'declined', 'cancelled'].includes(lowerStatus(value))

const sortByDateDesc = (items = [], fields = ['createdAt', 'dateTime', 'date']) => [...items].sort((a, b) => {
  const aDate = safeDate(fields.map((field) => a?.[field]).find(Boolean), 0).getTime()
  const bDate = safeDate(fields.map((field) => b?.[field]).find(Boolean), 0).getTime()
  return bDate - aDate
})

const dedupeByStableKey = (items = []) => {
  const seen = new Set()
  const output = []
  for (const item of items) {
    const key = toId(item?._id || item?.id || item?.userId) || normalizeText(item?.email || `${item?.name}-${item?.employeeCode}`)
    if (!key || seen.has(key)) continue
    seen.add(key)
    output.push(item)
  }
  return output
}

const fetchTenantDocs = async (db, collectionNames = [], { query = {}, sort = { createdAt: -1 }, limit = 1000 } = {}) => {
  const lists = await Promise.all(collectionNames.map(async (name) => {
    try {
      return await db.collection(name).find(query).sort(sort).limit(limit).toArray()
    } catch (_error) {
      return []
    }
  }))
  return dedupeByStableKey(lists.flat())
}

const emptyTenantSnapshot = () => ({
  employees: [],
  managers: [],
  hrUsers: [],
  departments: [],
  attendance: [],
  leaves: [],
  payroll: [],
  announcements: [],
  tasks: [],
  performance: [],
  tickets: [],
  holidays: [],
  notifications: [],
  activities: []
})

const getTenantSnapshot = async (companyId, tenantDbOverride = null) => {
  if (!tenantDbOverride && !toObjectId(companyId)) return emptyTenantSnapshot()

  try {
    const db = tenantDbOverride || (await getTenantConnectionForCompany(companyId)).db
    const [
      employees,
      managers,
      hrUsers,
      departments,
      attendance,
      leaves,
      payroll,
      announcements,
      tasks,
      performance,
      tickets,
      holidays,
      notifications,
      activities
    ] = await Promise.all([
      fetchTenantDocs(db, ['employees', 'employee_profiles']),
      fetchTenantDocs(db, ['managers', 'manager_profiles']),
      fetchTenantDocs(db, ['hrUsers', 'hrs', 'hr_profiles']),
      fetchTenantDocs(db, ['departments']),
      fetchTenantDocs(db, ['attendance', 'attendances'], { sort: { date: -1, createdAt: -1 }, limit: 5000 }),
      fetchTenantDocs(db, ['leaves', 'employeeLeaves', 'employee_leaves'], { sort: { createdAt: -1, fromDate: -1 }, limit: 5000 }),
      fetchTenantDocs(db, ['payroll', 'payrolls'], { sort: { createdAt: -1, month: -1 }, limit: 5000 }),
      fetchTenantDocs(db, ['announcements'], { limit: 100 }),
      fetchTenantDocs(db, ['tasks', 'managerTasks'], { limit: 5000 }),
      fetchTenantDocs(db, ['performanceReviews', 'performance_reviews', 'managerPerformance', 'performance'], { limit: 5000 }),
      fetchTenantDocs(db, ['tickets', 'supportTickets', 'support_tickets'], { limit: 1000 }),
      fetchTenantDocs(db, ['holidays'], { sort: { date: 1 }, limit: 50 }),
      fetchTenantDocs(db, ['notifications'], { limit: 100 }),
      fetchTenantDocs(db, ['activityLogs', 'managerMessages'], { sort: { createdAt: -1, dateTime: -1 }, limit: 100 })
    ])

    return {
      employees,
      managers,
      hrUsers,
      departments,
      attendance,
      leaves,
      payroll,
      announcements,
      tasks,
      performance,
      tickets,
      holidays,
      notifications,
      activities
    }
  } catch (_error) {
    return emptyTenantSnapshot()
  }
}

const userCompanyFilter = (companyIds = []) => {
  const ids = companyIds.map(toObjectId).filter(Boolean)
  if (!ids.length) return {}
  return {
    $or: [
      { companyId: { $in: ids } },
      { companyIds: { $in: ids } }
    ]
  }
}

const getUserContext = async (userId) => {
  const user = await User.findById(userId).lean()
  if (!user) {
    throw Object.assign(new Error('User not found'), { statusCode: 404 })
  }
  return user
}

const companyIdsForUser = (user = {}) => {
  const ids = [
    ...(Array.isArray(user.companyIds) ? user.companyIds : []),
    user.companyId
  ]
    .map(toId)
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
  return [...new Set(ids)]
}

const getPrimaryCompanyForUser = async (user = {}) => {
  const ids = companyIdsForUser(user)
  if (!ids.length) {
    throw Object.assign(new Error('No company is assigned to this user'), { statusCode: 404 })
  }
  const company = await Company.findById(ids[0]).lean()
  if (!company) {
    throw Object.assign(new Error('Assigned company not found'), { statusCode: 404 })
  }
  return company
}

const normalizePerson = (person = {}, role = '') => ({
  id: toId(person._id || person.id || person.userId),
  _id: toId(person._id || person.id || person.userId),
  userId: toId(person.userId || person._id || person.id),
  name: person.name || person.employeeName || person.fullName || '-',
  email: person.email || '',
  role: lowerStatus(person.role || role),
  status: lowerStatus(person.status || 'active'),
  employeeCode: person.employeeCode || person.employeeId || '',
  designation: person.designation || person.roleTitle || person.jobTitle || '',
  department: person.department || person.departmentName || '',
  departmentId: toId(person.departmentId || person.department?._id || person.department),
  managerId: toId(person.managerId || person.assignedManagerId || person.reportingManagerId),
  managerEmail: person.managerEmail || '',
  managerName: person.managerName || person.reportingManager || '',
  joiningDate: person.joiningDate || person.createdAt || null,
  createdAt: person.createdAt || person.joiningDate || null,
  lastLogin: person.lastLogin || null,
  salaryAmount: numberValue(person.salaryAmount ?? person.monthlySalary ?? person.salary ?? person.baseSalary),
  monthlySalary: numberValue(person.monthlySalary ?? person.salaryAmount ?? person.salary ?? person.baseSalary)
})

const mergePeople = (globalUsers = [], tenantPeople = [], role = '') => {
  const merged = new Map()
  for (const person of tenantPeople) {
    const normalized = normalizePerson(person, role)
    const key = normalized.email || normalized.userId || normalized.id || normalized.employeeCode
    if (key) merged.set(key, normalized)
  }
  for (const person of globalUsers) {
    const normalized = normalizePerson(person, person.role || role)
    const key = normalized.email || normalized.userId || normalized.id || normalized.employeeCode
    if (!key) continue
    merged.set(key, { ...(merged.get(key) || {}), ...normalized })
  }
  return [...merged.values()]
}

const getCompanyPeople = async (companyId, tenantDbOverride = null) => {
  const snapshot = await getTenantSnapshot(companyId, tenantDbOverride)
  const companyUsers = await User.find(userCompanyFilter([companyId])).sort({ createdAt: -1 }).lean()

  return {
    snapshot,
    allUsers: companyUsers,
    employees: mergePeople(companyUsers.filter((user) => user.role === 'employee'), snapshot.employees, 'employee'),
    managers: mergePeople(companyUsers.filter((user) => user.role === 'manager'), snapshot.managers, 'manager'),
    hrUsers: mergePeople(companyUsers.filter((user) => user.role === 'hr'), snapshot.hrUsers, 'hr')
  }
}

const personMatches = (record = {}, person = {}) => {
  const candidates = [
    record.employeeId,
    record.userId,
    record.employee,
    record.assignedEmployeeId,
    record.employeeEmail,
    record.email,
    record.employeeName,
    record.name
  ].map((value) => normalizeText(toId(value) || value))

  const personKeys = [
    person.id,
    person._id,
    person.userId,
    person.email,
    person.employeeCode,
    person.name
  ].map((value) => normalizeText(value))

  return personKeys.some((key) => key && candidates.includes(key))
}

const recordsForPerson = (records = [], person = {}) => records.filter((record) => personMatches(record, person))

const attendanceForDate = (attendance = [], people = [], key = dateKey()) => {
  const rows = attendance.filter((item) => dateKey(item.date || item.createdAt) === key)
  const presentRows = rows.filter((item) => isPresentStatus(item.status))
  const explicitAbsent = rows.filter((item) => isAbsentStatus(item.status)).length
  const present = presentRows.length
  const absent = rows.length ? Math.max(explicitAbsent, Math.max(people.length - present, 0)) : 0
  return { rows, present, absent, total: people.length || rows.length }
}

const buildAttendanceTrend = (attendance = [], people = [], days = 7) => {
  const today = startOfDay()
  return Array.from({ length: days }, (_value, index) => {
    const day = addDays(today, index - (days - 1))
    const key = dateKey(day)
    const summary = attendanceForDate(attendance, people, key)
    return {
      date: key.slice(5),
      day: day.toLocaleString('en-US', { weekday: 'short' }),
      present: summary.present,
      absent: summary.absent
    }
  })
}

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
].map((value) => normalizeText(value)).filter(Boolean))

const employeeDepartmentAliases = (employee = {}) => ([
  employee.departmentId,
  employee.department,
  employee.departmentName,
  employee.departmentTitle,
  employee.departmentCode
].map((value) => normalizeText(value)).filter(Boolean))

const getPayrollAmount = (row = {}) => numberValue(row.netSalary ?? row.netPay ?? row.netPayout ?? row.total ?? row.amount ?? row.grossSalary ?? row.totalSalary ?? row.payroll ?? 0)
const getPayrollMonth = (row = {}) => {
  const year = row.year || row.payrollYear || row.salaryYear
  const rawMonth = row.month || row.payrollMonth || row.salaryMonth
  if (year && rawMonth) {
    const normalizedMonth = String(rawMonth).padStart(2, '0').slice(-2)
    return `${year}-${normalizedMonth}`
  }
  if (rawMonth) {
    const text = String(rawMonth)
    if (/^\d{4}-\d{2}/.test(text)) return text.slice(0, 7)
  }
  return monthKey(row.date || row.payrollDate || row.generatedAt || row.createdAt || row.updatedAt)
}

const getMonthlySalaryTotal = (people = []) => people
  .filter((person) => !['inactive', 'suspended', 'resigned'].includes(lowerStatus(person.status)))
  .reduce((sum, person) => sum + numberValue(person.monthlySalary ?? person.salaryAmount), 0)

const buildPayrollTrend = (payroll = [], people = [], months = 6) => {
  const currentKey = monthKey()
  const fallbackMonthlyTotal = getMonthlySalaryTotal(people)
  const keys = Array.from({ length: months }, (_value, index) => monthKey(addMonths(new Date(), index - (months - 1))))
  return keys.map((key) => {
    const monthRows = payroll.filter((row) => getPayrollMonth(row) === key)
    const generatedTotal = monthRows.reduce((sum, row) => sum + getPayrollAmount(row), 0)
    const total = generatedTotal || (key === currentKey ? fallbackMonthlyTotal : 0)
    return {
      month: monthLabel(key).replace(` ${new Date(key).getFullYear()}`, ''),
      total,
      payroll: Number((total / 100000).toFixed(2))
    }
  })
}

const leaveStatusCounts = (leaves = []) => ({
  pending: leaves.filter((item) => isPendingStatus(item.status)).length,
  approved: leaves.filter((item) => isApprovedStatus(item.status)).length,
  rejected: leaves.filter((item) => isRejectedStatus(item.status)).length
})

const buildLeaveBalance = (leaves = [], person = null) => {
  const personLeaves = person ? recordsForPerson(leaves, person) : leaves
  const approved = personLeaves.filter((item) => isApprovedStatus(item.status))
  const used = approved.reduce((sum, item) => {
    const from = safeDate(item.fromDate || item.startDate || item.date)
    const to = safeDate(item.toDate || item.endDate || item.fromDate || item.startDate || item.date)
    const days = Math.max(1, Math.round((to - from) / 86400000) + 1)
    return sum + days
  }, 0)
  const policy = { casual: 12, sick: 12, earned: 15 }
  return {
    casual: Math.max(0, policy.casual - Math.min(used, policy.casual)),
    sick: policy.sick,
    earned: policy.earned
  }
}

const departmentStrength = (employees = [], departments = []) => {
  const countByDepartmentId = new Map()
  const aliasIndex = new Map()

  for (const department of departments) {
    const id = String(department._id || department.id || '')
    if (!id) continue
    countByDepartmentId.set(id, 0)
    for (const alias of departmentAliases(department)) {
      aliasIndex.set(alias, id)
    }
  }

  if (countByDepartmentId.size > 0) {
    for (const employee of employees) {
      const matchedIds = new Set()
      for (const alias of employeeDepartmentAliases(employee)) {
        const departmentId = aliasIndex.get(alias)
        if (departmentId) matchedIds.add(departmentId)
      }
      for (const departmentId of matchedIds) {
        countByDepartmentId.set(departmentId, (countByDepartmentId.get(departmentId) || 0) + 1)
      }
    }

    return departments.map((department) => {
      const id = String(department._id || department.id || '')
      const departmentName = department.name || department.department || department.title || 'Department'
      const count = countByDepartmentId.get(id) || 0
      return { department: departmentName, totalEmployees: count, count }
    })
  }

  const byDepartment = new Map()
  for (const employee of employees) {
    const name = employee.department || employee.departmentName || 'Unassigned'
    byDepartment.set(name, (byDepartment.get(name) || 0) + 1)
  }
  return [...byDepartment.entries()]
    .map(([department, count]) => ({ department, totalEmployees: count, count }))
    .sort((a, b) => b.count - a.count)
}

const configuredDepartmentCount = (departments = []) => {
  const seen = new Set()

  for (const department of departments) {
    const id = String(department._id || department.id || '').trim()
    const name = String(department.name || department.department || department.title || '').trim().toLowerCase()
    const key = id || name
    if (!key) continue
    seen.add(key)
  }

  return seen.size
}

const countTenantDepartments = async (tenantDb, departments = []) => {
  if (!tenantDb) return configuredDepartmentCount(departments)

  try {
    const count = await tenantDb.collection('departments').countDocuments({})
    return Number.isFinite(Number(count)) ? Number(count) : configuredDepartmentCount(departments)
  } catch (_error) {
    return configuredDepartmentCount(departments)
  }
}

const mapLeavePreview = (leaves = [], people = []) => {
  const peopleByKey = new Map()
  people.forEach((person) => {
    ;[person.id, person.userId, person.email, person.employeeCode, person.name].filter(Boolean).forEach((key) => peopleByKey.set(normalizeText(key), person))
  })

  return sortByDateDesc(leaves).slice(0, 8).map((item, index) => {
    const employeeKey = normalizeText(item.employeeId || item.userId || item.employeeEmail || item.employeeName)
    const person = peopleByKey.get(employeeKey)
    return {
      id: toId(item._id || item.id) || `leave-${index + 1}`,
      employeeName: item.employeeName || person?.name || '-',
      leaveType: item.leaveType || item.type || 'Leave',
      type: item.leaveType || item.type || 'Leave',
      status: lowerStatus(item.status || 'pending'),
      fromDate: item.fromDate || item.startDate || item.date || item.createdAt,
      toDate: item.toDate || item.endDate || item.fromDate || item.startDate || item.date || item.createdAt,
      startDate: item.fromDate || item.startDate || item.date || item.createdAt,
      endDate: item.toDate || item.endDate || item.fromDate || item.startDate || item.date || item.createdAt
    }
  })
}

const mapAttendancePreview = (attendance = [], people = [], key = dateKey()) => {
  const rows = attendance.filter((item) => dateKey(item.date || item.createdAt) === key)
  return rows.slice(0, 8).map((item, index) => {
    const person = people.find((candidate) => personMatches(item, candidate))
    return {
      id: toId(item._id || item.id) || `attendance-${index + 1}`,
      employeeName: item.employeeName || person?.name || '-',
      status: lowerStatus(item.status || 'absent'),
      checkIn: item.checkIn || item.punchIn || '',
      checkOut: item.checkOut || item.punchOut || '',
      workingHours: numberValue(item.workingHours ?? item.hours ?? 0)
    }
  })
}

const buildActivityRows = (rows = [], fallbackModule = 'Dashboard') => sortByDateDesc(rows, ['createdAt', 'dateTime']).slice(0, 12).map((item, index) => ({
  id: toId(item._id || item.id) || `activity-${index + 1}`,
  module: item.module || fallbackModule,
  action: item.action || item.subject || item.title || 'Update',
  message: item.message || item.description || item.subject || item.title || 'Activity update',
  createdAt: item.createdAt || item.dateTime || new Date().toISOString(),
  time: item.createdAt || item.dateTime || new Date().toISOString()
}))

const upcomingHolidays = (holidays = []) => {
  const today = startOfDay()
  return holidays
    .filter((holiday) => safeDate(holiday.date || holiday.startsAt, 0) >= today)
    .sort((a, b) => safeDate(a.date || a.startsAt) - safeDate(b.date || b.startsAt))
    .slice(0, 5)
    .map((holiday, index) => ({
      id: toId(holiday._id || holiday.id) || `holiday-${index + 1}`,
      name: holiday.name || holiday.title || 'Holiday',
      date: dateKey(holiday.date || holiday.startsAt)
    }))
}

const buildCompanyAlerts = ({ company, employees, leaves, attendanceSummary }) => {
  const alerts = []
  const usagePercent = company?.employeeLimit ? Math.round((employees.length / Number(company.employeeLimit || 1)) * 100) : 0
  const leaveCounts = leaveStatusCounts(leaves)
  if (usagePercent >= 90) {
    alerts.push({
      id: 'employee-limit',
      severity: 'warning',
      title: 'Employee limit nearing capacity',
      message: `${usagePercent}% of the configured employee limit is in use.`
    })
  }
  if (leaveCounts.pending > 0) {
    alerts.push({
      id: 'pending-leaves',
      severity: 'warning',
      title: 'Pending leave requests',
      message: `${leaveCounts.pending} leave request${leaveCounts.pending === 1 ? '' : 's'} need review.`
    })
  }
  if (attendanceSummary.absent > 0) {
    alerts.push({
      id: 'attendance-absence',
      severity: 'info',
      title: 'Attendance follow-up',
      message: `${attendanceSummary.absent} employee${attendanceSummary.absent === 1 ? '' : 's'} are absent today.`
    })
  }
  return alerts
}

const monthlyRevenueTotal = async (date = new Date()) => {
  const from = startOfMonth(date)
  const to = endOfMonth(date)
  const [paymentAgg, invoiceAgg] = await Promise.all([
    Payment.aggregate([
      { $match: { status: { $in: ACTIVE_PAYMENT_STATUSES }, transactionDate: { $gte: from, $lte: to } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
    ]),
    Invoice.aggregate([
      { $match: { status: 'paid', createdAt: { $gte: from, $lte: to } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
    ])
  ])

  const payment = paymentAgg[0] || { total: 0, count: 0 }
  const invoice = invoiceAgg[0] || { total: 0, count: 0 }
  return {
    total: Number(payment.total || invoice.total || 0),
    count: Number(payment.count || invoice.count || 0)
  }
}

const getDatabaseHealth = () => {
  const readyState = mongoose.connection.readyState
  const statusMap = {
    0: 'Disconnected',
    1: 'Operational',
    2: 'Connecting',
    3: 'Disconnecting'
  }
  return statusMap[readyState] || 'Unknown'
}

const systemHealthPayload = () => {
  const uptimeSeconds = Math.max(0, Math.floor(process.uptime ? process.uptime() : 0))
  const days = Math.floor(uptimeSeconds / 86400)
  const hours = Math.floor((uptimeSeconds % 86400) / 3600)
  return {
    apiStatus: 'Operational',
    databaseStatus: getDatabaseHealth(),
    storageStatus: 'Operational',
    queueStatus: 'Operational',
    emailStatus: 'Operational',
    uptime: days > 0 ? `${days}d ${hours}h` : `${hours}h`,
    lastCheckedAt: new Date().toISOString()
  }
}

const collectSupportTickets = async ({ status = 'all', priority = 'all' } = {}) => {
  const companies = await Company.find({}).select({ companyName: 1 }).lean()
  const ticketLists = await Promise.all(companies.map(async (company) => {
    const snapshot = await getTenantSnapshot(company._id)
    return snapshot.tickets.map((ticket) => ({
      ...ticket,
      companyId: toId(company._id),
      companyName: company.companyName
    }))
  }))
  const matcher = makeTextMatcher('')
  return ticketLists.flat()
    .filter((ticket) => status === 'all' || lowerStatus(ticket.status) === lowerStatus(status))
    .filter((ticket) => priority === 'all' || lowerStatus(ticket.priority) === lowerStatus(priority))
    .filter(matcher)
}

const superAdminCounts = async () => {
  const currentRevenue = await monthlyRevenueTotal()
  const [
    totalCompanies,
    activeCompanies,
    totalAdmins,
    totalUsers,
    activeUsers,
    activeSubscriptions
  ] = await Promise.all([
    Company.countDocuments({}),
    Company.countDocuments({ status: 'active' }),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ role: { $in: PEOPLE_ROLES } }),
    User.countDocuments({ role: { $in: PEOPLE_ROLES }, status: 'active' }),
    Subscription.countDocuments({ status: 'active' })
  ])

  return {
    totalCompanies,
    activeCompanies,
    totalAdmins,
    totalUsers,
    activeUsers,
    activeSubscriptions,
    monthlyRevenue: currentRevenue.total,
    systemHealth: getDatabaseHealth() === 'Operational' ? 'Operational' : 'Attention Needed'
  }
}

const buildRevenueDeals = async () => {
  const keys = Array.from({ length: 12 }, (_value, index) => monthKey(addMonths(new Date(), index - 11)))
  const from = startOfMonth(addMonths(new Date(), -11))
  const [payments, invoices] = await Promise.all([
    Payment.find({ status: { $in: ACTIVE_PAYMENT_STATUSES }, transactionDate: { $gte: from } }).lean(),
    Invoice.find({ status: 'paid', createdAt: { $gte: from } }).lean()
  ])

  return keys.map((key) => {
    const paymentRows = payments.filter((payment) => monthKey(payment.transactionDate || payment.createdAt) === key)
    const invoiceRows = invoices.filter((invoice) => monthKey(invoice.createdAt || invoice.dueDate) === key)
    const paymentTotal = paymentRows.reduce((sum, item) => sum + numberValue(item.amount), 0)
    const invoiceTotal = invoiceRows.reduce((sum, item) => sum + numberValue(item.amount), 0)
    return {
      month: monthLabel(key).split(' ')[0],
      revenue: paymentTotal || invoiceTotal,
      deals: paymentRows.length || invoiceRows.length
    }
  })
}

const buildLeadSources = async () => {
  const companies = await Company.find({}).select({ status: 1, plan: 1 }).lean()
  if (!companies.length) return []
  const groups = new Map()
  for (const company of companies) {
    const source = company.plan || 'Unassigned'
    groups.set(source, (groups.get(source) || 0) + 1)
  }
  return [...groups.entries()].map(([source, count]) => ({
    source,
    value: Math.round((count / companies.length) * 100)
  }))
}

const buildSalesFunnel = async () => {
  const [companies, activeCompanies, subscriptions, paidInvoices, autoRenewals] = await Promise.all([
    Company.countDocuments({}),
    Company.countDocuments({ status: 'active' }),
    Subscription.countDocuments({}),
    Invoice.countDocuments({ status: 'paid' }),
    Subscription.countDocuments({ status: 'active', autoRenewal: true })
  ])
  return [
    { stage: 'Companies', count: companies },
    { stage: 'Active', count: activeCompanies },
    { stage: 'Subscribed', count: subscriptions },
    { stage: 'Paid', count: paidInvoices },
    { stage: 'Auto Renewal', count: autoRenewals }
  ].filter((item) => item.count > 0)
}

const recentActivityFeed = async (limit = 12) => {
  const [auditLogs, companies, admins] = await Promise.all([
    AuditLog.find({}).sort({ dateTime: -1 }).limit(limit).lean(),
    Company.find({ 'activityLogs.0': { $exists: true } }).select({ companyName: 1, activityLogs: 1 }).limit(20).lean(),
    Admin.find({ 'activityLogs.0': { $exists: true } }).select({ name: 1, activityLogs: 1 }).limit(20).lean()
  ])

  const auditItems = auditLogs.map((log) => ({
    id: toId(log._id),
    title: log.action || 'Activity',
    description: log.description || `${log.module || 'Platform'} activity by ${log.actorName || 'System'}`,
    type: log.category || log.module || 'Audit',
    severity: log.severity || 'low',
    createdAt: log.dateTime || log.createdAt
  }))

  const companyItems = companies.flatMap((company) => (company.activityLogs || []).map((log) => ({
    id: toId(log._id) || `${toId(company._id)}-${log.dateTime}`,
    title: log.action || 'Company activity',
    description: log.description || company.companyName,
    type: 'Company',
    severity: 'info',
    createdAt: log.dateTime || company.updatedAt
  })))

  const adminItems = admins.flatMap((admin) => (admin.activityLogs || []).map((log) => ({
    id: toId(log._id) || `${toId(admin._id)}-${log.dateTime}`,
    title: log.action || 'Admin activity',
    description: log.description || admin.name,
    type: log.module || 'Admin',
    severity: 'info',
    createdAt: log.dateTime || admin.updatedAt
  })))

  return sortByDateDesc([...auditItems, ...companyItems, ...adminItems], ['createdAt']).slice(0, limit)
}

export const getSuperAdminOverview = async () => {
  const [stats, revenueDeals, leadSources, salesFunnel, tickets, recentActivities] = await Promise.all([
    superAdminCounts(),
    buildRevenueDeals(),
    buildLeadSources(),
    buildSalesFunnel(),
    collectSupportTickets(),
    recentActivityFeed(12)
  ])

  const supportSummary = {
    openTickets: tickets.filter((ticket) => ['open', 'new'].includes(lowerStatus(ticket.status))).length,
    pendingTickets: tickets.filter((ticket) => ['pending', 'in_progress', 'escalated'].includes(lowerStatus(ticket.status))).length,
    resolvedTickets: tickets.filter((ticket) => ['resolved', 'closed'].includes(lowerStatus(ticket.status))).length
  }

  return {
    stats,
    revenueDeals,
    leadSources,
    salesFunnel,
    supportSummary,
    recentActivities
  }
}

export const getSuperAdminStats = async () => ({
  stats: await superAdminCounts(),
  systemHealth: systemHealthPayload()
})

export const globalSearch = async (query = '') => {
  const search = String(query || '').trim()
  if (!search) return { items: [] }
  const regex = new RegExp(escapeRegex(search), 'i')
  const [companies, users, invoices] = await Promise.all([
    Company.find({ $or: [{ companyName: regex }, { companyCode: regex }, { email: regex }] }).limit(6).lean(),
    User.find({ $or: [{ name: regex }, { email: regex }, { role: regex }] }).limit(6).lean(),
    Invoice.find({ invoiceNumber: regex }).populate('company').limit(6).lean()
  ])

  return {
    items: [
      ...companies.map((item) => ({ id: toId(item._id), type: 'company', title: item.companyName, subtitle: item.email, path: '/super-admin/company-management' })),
      ...users.map((item) => ({ id: toId(item._id), type: 'user', title: item.name, subtitle: `${item.email} - ${item.role}`, path: '/super-admin/admin-management' })),
      ...invoices.map((item) => ({ id: toId(item._id), type: 'invoice', title: item.invoiceNumber, subtitle: item.company?.companyName || 'Invoice', path: '/super-admin/subscription-and-billing/invoice-management' }))
    ]
  }
}

export const getTotalCompanies = async ({ search = '', status = 'all', page = 1, limit = 10 } = {}) => {
  const query = {}
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i')
    query.$or = [{ companyName: regex }, { companyCode: regex }, { email: regex }, { industry: regex }]
  }
  if (status !== 'all') query.status = lowerStatus(status)

  const [items, total, active, inactive, suspended, trial, expired] = await Promise.all([
    Company.find(query).sort({ createdAt: -1 }).skip((Math.max(1, Number(page) || 1) - 1) * Math.max(1, Number(limit) || 10)).limit(Math.max(1, Number(limit) || 10)).lean(),
    Company.countDocuments(query),
    Company.countDocuments({ status: 'active' }),
    Company.countDocuments({ status: 'inactive' }),
    Company.countDocuments({ status: 'suspended' }),
    Company.countDocuments({ status: 'trial' }),
    Company.countDocuments({ status: 'expired' })
  ])

  return {
    total,
    active,
    inactive,
    suspended,
    trial,
    expired,
    items: items.map((company) => ({
      id: toId(company._id),
      companyName: company.companyName,
      code: company.companyCode,
      industry: company.industry,
      status: company.status,
      createdAt: company.createdAt
    })),
    pagination: buildPagination({ page, limit, total })
  }
}

export const getActiveUsers = async ({ search = '', status = 'all', page = 1, limit = 10 } = {}) => {
  const query = { role: { $in: PEOPLE_ROLES } }
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i')
    query.$or = [{ name: regex }, { email: regex }, { role: regex }]
  }
  if (status !== 'all') query.status = lowerStatus(status)

  const now = new Date()
  const dayStart = startOfDay(now)
  const weekStart = addDays(dayStart, -7)
  const monthStart = startOfMonth(now)
  const pageNumber = Math.max(1, Number(page) || 1)
  const pageSize = Math.max(1, Number(limit) || 10)
  const [items, total, activeToday, activeThisWeek, activeThisMonth, inactive, blocked] = await Promise.all([
    User.find(query).populate('companyId').sort({ lastLogin: -1, createdAt: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).lean(),
    User.countDocuments(query),
    User.countDocuments({ role: { $in: PEOPLE_ROLES }, lastLogin: { $gte: dayStart } }),
    User.countDocuments({ role: { $in: PEOPLE_ROLES }, lastLogin: { $gte: weekStart } }),
    User.countDocuments({ role: { $in: PEOPLE_ROLES }, lastLogin: { $gte: monthStart } }),
    User.countDocuments({ role: { $in: PEOPLE_ROLES }, status: 'inactive' }),
    User.countDocuments({ role: { $in: PEOPLE_ROLES }, status: { $in: ['locked', 'suspended'] } })
  ])

  return {
    total,
    activeToday,
    activeThisWeek,
    activeThisMonth,
    inactive,
    blocked,
    items: items.map((user) => ({
      id: toId(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      company: user.companyId?.companyName || '',
      status: user.status,
      lastLogin: user.lastLogin
    })),
    pagination: buildPagination({ page, limit, total })
  }
}

export const getActiveSubscriptions = async ({ status = 'all', page = 1, limit = 10 } = {}) => {
  const query = {}
  if (status !== 'all') query.status = lowerStatus(status)
  const pageNumber = Math.max(1, Number(page) || 1)
  const pageSize = Math.max(1, Number(limit) || 10)
  const [items, total, active, trial, expired, cancelled, expiringSoon] = await Promise.all([
    Subscription.find(query).populate('company').populate('plan').populate('customPlan').sort({ createdAt: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).lean(),
    Subscription.countDocuments(query),
    Subscription.countDocuments({ status: 'active' }),
    Subscription.countDocuments({ status: 'trial' }),
    Subscription.countDocuments({ status: 'expired' }),
    Subscription.countDocuments({ status: 'cancelled' }),
    Subscription.countDocuments({ status: 'active', endDate: { $lte: addDays(new Date(), 30), $gte: new Date() } })
  ])

  return {
    total,
    active,
    trial,
    expired,
    cancelled,
    expiringSoon,
    items: items.map((item) => ({
      id: toId(item._id),
      company: item.company?.companyName || '',
      plan: item.plan?.name || item.customPlan?.name || '',
      status: item.status,
      startDate: item.startDate,
      endDate: item.endDate,
      autoRenew: item.autoRenewal
    })),
    pagination: buildPagination({ page, limit, total })
  }
}

export const getMonthlyRevenue = async ({ from, to, page = 1, limit = 10 } = {}) => {
  const now = new Date()
  const current = await monthlyRevenueTotal(now)
  const previous = await monthlyRevenueTotal(addMonths(now, -1))
  const growthPercentage = previous.total ? ((current.total - previous.total) / previous.total) * 100 : 0

  const rangeQuery = {}
  const fromDate = from ? safeDate(from) : startOfMonth(now)
  const toDate = to ? endOfDay(safeDate(to)) : endOfMonth(now)
  rangeQuery.createdAt = { $gte: fromDate, $lte: toDate }

  const pageNumber = Math.max(1, Number(page) || 1)
  const pageSize = Math.max(1, Number(limit) || 10)
  const [invoices, total, paidInvoices, unpaidInvoices, failedPayments] = await Promise.all([
    Invoice.find(rangeQuery).populate('company').sort({ createdAt: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).lean(),
    Invoice.countDocuments(rangeQuery),
    Invoice.countDocuments({ ...rangeQuery, status: 'paid' }),
    Invoice.countDocuments({ ...rangeQuery, status: { $in: ['pending', 'overdue'] } }),
    Payment.countDocuments({ status: 'failed', createdAt: rangeQuery.createdAt })
  ])

  return {
    currentMonthRevenue: current.total,
    previousMonthRevenue: previous.total,
    growthPercentage,
    paidInvoices,
    unpaidInvoices,
    failedPayments,
    items: invoices.map((invoice) => ({
      id: toId(invoice._id),
      invoiceNo: invoice.invoiceNumber,
      company: invoice.company?.companyName || '',
      amount: invoice.amount,
      status: invoice.status,
      date: invoice.createdAt || invoice.dueDate
    })),
    pagination: buildPagination({ page, limit, total })
  }
}

export const getSupportTicketSummary = async ({ status = 'all', priority = 'all', page = 1, limit = 10 } = {}) => {
  const tickets = await collectSupportTickets({ status, priority })
  const mapped = sortByDateDesc(tickets).map((ticket, index) => ({
    id: toId(ticket._id || ticket.id) || `ticket-${index + 1}`,
    ticketId: ticket.ticketNo || ticket.ticketId || `TCK-${index + 1}`,
    subject: ticket.subject || ticket.title || 'Support request',
    company: ticket.companyName || '',
    priority: lowerStatus(ticket.priority || 'medium'),
    status: lowerStatus(ticket.status || 'open'),
    createdAt: ticket.createdAt || ticket.dateTime || new Date()
  }))
  const paged = slicePage(mapped, { page, limit })
  return {
    totalTickets: mapped.length,
    openTickets: mapped.filter((item) => ['open', 'new'].includes(item.status)).length,
    inProgressTickets: mapped.filter((item) => ['in_progress', 'pending'].includes(item.status)).length,
    escalatedTickets: mapped.filter((item) => item.status === 'escalated').length,
    resolvedTickets: mapped.filter((item) => item.status === 'resolved').length,
    closedTickets: mapped.filter((item) => item.status === 'closed').length,
    criticalTickets: mapped.filter((item) => item.priority === 'critical').length,
    ...paged
  }
}

export const getSystemHealth = async () => {
  const logs = await AuditLog.find({ module: 'Dashboard', action: /HEALTH_CHECK/ }).sort({ dateTime: -1 }).limit(10).lean()
  return {
    ...systemHealthPayload(),
    logs: logs.map((log) => ({
      id: toId(log._id),
      status: log.status,
      apiStatus: 'Operational',
      databaseStatus: getDatabaseHealth(),
      storageStatus: 'Operational',
      uptime: systemHealthPayload().uptime,
      createdAt: log.dateTime || log.createdAt
    }))
  }
}

export const runHealthCheck = async (actor = {}, requestMeta = {}) => {
  const health = systemHealthPayload()
  await AuditLog.create({
    actorUserId: toObjectId(actor.userId),
    actorName: actor.actorName || 'Super Admin',
    actorEmail: actor.actorEmail || '',
    actorRole: actor.actorRole || 'platform_admin',
    category: 'System Activity',
    module: 'Dashboard',
    action: 'HEALTH_CHECK_RUN',
    description: `Health check completed. API: ${health.apiStatus}, DB: ${health.databaseStatus}.`,
    ipAddress: String(requestMeta.ip || ''),
    userAgent: requestMeta.userAgent || '',
    severity: health.databaseStatus === 'Operational' ? 'low' : 'high',
    status: health.databaseStatus === 'Operational' ? 'success' : 'failed',
    dateTime: new Date()
  })
  return health
}

export const listActivities = async ({ search = '', severity = 'all', page = 1, limit = 10 } = {}) => {
  const query = {}
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i')
    query.$or = [{ action: regex }, { description: regex }, { module: regex }, { actorName: regex }]
  }
  if (severity !== 'all') {
    const map = { info: 'low', success: 'low', warning: 'medium', critical: 'critical' }
    query.severity = map[severity] || severity
  }
  const pageNumber = Math.max(1, Number(page) || 1)
  const pageSize = Math.max(1, Number(limit) || 10)
  const [items, total] = await Promise.all([
    AuditLog.find(query).sort({ dateTime: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).lean(),
    AuditLog.countDocuments(query)
  ])

  return {
    items: items.map((log) => ({
      id: toId(log._id),
      actor: log.actorName || 'System',
      actorRole: log.actorRole || '',
      module: log.module || '',
      action: log.action || '',
      description: log.description || '',
      severity: log.severity || 'low',
      time: log.dateTime || log.createdAt
    })),
    pagination: buildPagination({ page, limit, total })
  }
}

export const updateActivity = async (id, payload = {}) => {
  if (!toObjectId(id)) throw Object.assign(new Error('Invalid activity id'), { statusCode: 400 })
  const updated = await AuditLog.findByIdAndUpdate(id, {
    $set: {
      description: payload.description,
      severity: payload.severity,
      status: payload.status
    }
  }, { new: true })
  if (!updated) throw Object.assign(new Error('Activity not found'), { statusCode: 404 })
  return { item: toPlain(updated), message: 'Activity updated successfully' }
}

export const deleteActivity = async (id) => {
  if (!toObjectId(id)) throw Object.assign(new Error('Invalid activity id'), { statusCode: 400 })
  const deleted = await AuditLog.findByIdAndDelete(id)
  if (!deleted) throw Object.assign(new Error('Activity not found'), { statusCode: 404 })
  return { item: toPlain(deleted), message: 'Activity deleted successfully' }
}

const listCrudRecords = async (Model, query = {}, { page = 1, limit = 10, search = '', status = 'all' } = {}) => {
  const dbQuery = { ...query }
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i')
    dbQuery.$or = [{ name: regex }, { owner: regex }, { status: regex }]
  }
  if (status !== 'all') dbQuery.status = String(status)
  const pageNumber = Math.max(1, Number(page) || 1)
  const pageSize = Math.max(1, Number(limit) || 10)
  const [items, total] = await Promise.all([
    Model.find(dbQuery).sort({ updatedAt: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).lean(),
    Model.countDocuments(dbQuery)
  ])
  return {
    items: items.map(toPlain),
    pagination: buildPagination({ page, limit, total })
  }
}

const buildRecordPayload = (payload = {}) => ({
  name: String(payload.name || '').trim(),
  status: String(payload.status || 'Active').trim(),
  owner: String(payload.owner || 'Platform Team').trim(),
  value: payload.value ?? '',
  notes: String(payload.notes || '').trim()
})

export const listPlatformOverview = (query = {}) => listCrudRecords(PlatformOverviewItem, {}, query)

export const createPlatformOverview = async (payload = {}) => {
  const data = buildRecordPayload(payload)
  if (!data.name) throw Object.assign(new Error('Name is required'), { statusCode: 400 })
  const item = await PlatformOverviewItem.create(data)
  return { item: toPlain(item), message: 'Platform overview created successfully' }
}

export const getPlatformOverviewById = async (id) => {
  if (!toObjectId(id)) throw Object.assign(new Error('Invalid platform overview id'), { statusCode: 400 })
  const item = await PlatformOverviewItem.findById(id).lean()
  if (!item) throw Object.assign(new Error('Platform overview not found'), { statusCode: 404 })
  return { item: toPlain(item) }
}

export const updatePlatformOverview = async (id, payload = {}) => {
  if (!toObjectId(id)) throw Object.assign(new Error('Invalid platform overview id'), { statusCode: 400 })
  const data = buildRecordPayload(payload)
  if (!data.name) throw Object.assign(new Error('Name is required'), { statusCode: 400 })
  const item = await PlatformOverviewItem.findByIdAndUpdate(id, data, { new: true })
  if (!item) throw Object.assign(new Error('Platform overview not found'), { statusCode: 404 })
  return { item: toPlain(item), message: 'Platform overview updated successfully' }
}

export const deletePlatformOverview = async (id) => {
  if (!toObjectId(id)) throw Object.assign(new Error('Invalid platform overview id'), { statusCode: 400 })
  const item = await PlatformOverviewItem.findByIdAndDelete(id)
  if (!item) throw Object.assign(new Error('Platform overview not found'), { statusCode: 404 })
  return { item: toPlain(item), message: 'Platform overview deleted successfully' }
}

const buildWidgetPayload = (sectionKey, payload = {}) => ({
  sectionKey: String(sectionKey || '').trim(),
  name: String(payload.name || '').trim(),
  status: String(payload.status || 'Active').trim(),
  owner: String(payload.owner || 'Platform Team').trim(),
  value: payload.value ?? null,
  config: payload.config && typeof payload.config === 'object' ? payload.config : {}
})

export const listDashboardWidgets = (sectionKey, query = {}) => listCrudRecords(DashboardWidget, { sectionKey }, query)

export const createDashboardWidget = async (sectionKey, payload = {}) => {
  const data = buildWidgetPayload(sectionKey, payload)
  if (!data.sectionKey) throw Object.assign(new Error('Section key is required'), { statusCode: 400 })
  if (!data.name) throw Object.assign(new Error('Name is required'), { statusCode: 400 })
  const item = await DashboardWidget.create(data)
  return { item: toPlain(item), message: 'Dashboard widget created successfully' }
}

export const getDashboardWidgetById = async (sectionKey, id) => {
  if (!toObjectId(id)) throw Object.assign(new Error('Invalid dashboard widget id'), { statusCode: 400 })
  const item = await DashboardWidget.findOne({ _id: id, sectionKey }).lean()
  if (!item) throw Object.assign(new Error('Dashboard widget not found'), { statusCode: 404 })
  return { item: toPlain(item) }
}

export const updateDashboardWidget = async (sectionKey, id, payload = {}) => {
  if (!toObjectId(id)) throw Object.assign(new Error('Invalid dashboard widget id'), { statusCode: 400 })
  const data = buildWidgetPayload(sectionKey, payload)
  if (!data.name) throw Object.assign(new Error('Name is required'), { statusCode: 400 })
  const item = await DashboardWidget.findOneAndUpdate({ _id: id, sectionKey }, data, { new: true })
  if (!item) throw Object.assign(new Error('Dashboard widget not found'), { statusCode: 404 })
  return { item: toPlain(item), message: 'Dashboard widget updated successfully' }
}

export const deleteDashboardWidget = async (sectionKey, id) => {
  if (!toObjectId(id)) throw Object.assign(new Error('Invalid dashboard widget id'), { statusCode: 400 })
  const item = await DashboardWidget.findOneAndDelete({ _id: id, sectionKey })
  if (!item) throw Object.assign(new Error('Dashboard widget not found'), { statusCode: 404 })
  return { item: toPlain(item), message: 'Dashboard widget deleted successfully' }
}

export const getPremiumCrmOverview = async () => {
  const [stats, revenueSummary, recentCustomers] = await Promise.all([
    superAdminCounts(),
    RevenueAnalyticsRecord.find({ metricType: { $in: ['monthly_revenue', 'mrr', 'arr'] } }).sort({ recordedAt: -1 }).limit(12).lean(),
    Company.find({}).sort({ createdAt: -1 }).limit(8).lean()
  ])
  return {
    revenue: stats.monthlyRevenue,
    leads: stats.totalCompanies,
    winRate: stats.totalCompanies ? Math.round((stats.activeCompanies / stats.totalCompanies) * 100) : 0,
    stats,
    revenueSummary: revenueSummary.map(toPlain),
    recentCustomers: recentCustomers.map((company) => ({
      id: toId(company._id),
      name: company.companyName,
      status: company.status,
      plan: company.plan
    }))
  }
}

export const getCompanyAdminDashboard = async (actorUserId, context = {}) => {
  const user = await getUserContext(actorUserId)
  const company = context.company || await getPrimaryCompanyForUser(user)
  const { snapshot, employees, managers, hrUsers } = await getCompanyPeople(company._id, context.tenantDb)
  const today = attendanceForDate(snapshot.attendance, employees)
  const leaves = leaveStatusCounts(snapshot.leaves)
  const payrollTrend = buildPayrollTrend(snapshot.payroll, [...employees, ...managers, ...hrUsers])
  const monthlyPayroll = payrollTrend[payrollTrend.length - 1]?.total || 0
  const departments = departmentStrength(employees, snapshot.departments)
  const totalDepartments = await countTenantDepartments(context.tenantDb, snapshot.departments)

  return {
    profile: { name: user.name, role: user.role },
    totalEmployees: employees.length,
    totalHR: hrUsers.length,
    totalManagers: managers.length,
    totalDepartments,
    todayAttendance: today,
    presentToday: today.present,
    absentToday: today.absent,
    pendingLeaves: leaves.pending,
    approvedLeaves: leaves.approved,
    rejectedLeaves: leaves.rejected,
    monthlyPayroll,
    attendanceChartData: buildAttendanceTrend(snapshot.attendance, employees),
    payrollChartData: payrollTrend,
    departmentWiseEmployees: departments,
    recentEmployees: sortByDateDesc(employees).slice(0, 8),
    recentLeaveRequests: mapLeavePreview(snapshot.leaves, employees),
    companyProfileSummary: {
      companyName: company.companyName,
      companyCode: company.companyCode,
      plan: company.plan,
      status: company.status,
      timezone: company.timezone,
      currency: company.currency,
      location: [company.city, company.state, company.country].filter(Boolean).join(', '),
      employeeLimit: company.employeeLimit
    },
    alerts: buildCompanyAlerts({ company, employees, leaves: snapshot.leaves, attendanceSummary: today }),
    currentMonthLabel: currentMonthLabel()
  }
}

export const getHrDashboard = async (actorUserId, context = {}) => {
  const user = await getUserContext(actorUserId)
  const company = context.company || await getPrimaryCompanyForUser(user)
  const { snapshot, employees } = await getCompanyPeople(company._id, context.tenantDb)
  const today = attendanceForDate(snapshot.attendance, employees)
  const leaves = leaveStatusCounts(snapshot.leaves)
  const departments = departmentStrength(employees, snapshot.departments)
  const totalDepartments = await countTenantDepartments(context.tenantDb, snapshot.departments)
  const person = normalizePerson(user, 'hr')
  const personalAttendance = mapAttendancePreview(recordsForPerson(snapshot.attendance, person), [person])[0]

  return {
    profile: { name: user.name, role: user.role },
    totalEmployees: employees.length,
    presentToday: today.present,
    absentToday: today.absent,
    pendingLeaves: leaves.pending,
    totalDepartments,
    leaveBalance: buildLeaveBalance(snapshot.leaves, person),
    todayAttendancePreview: personalAttendance ? [personalAttendance] : [],
    attendanceTrend: buildAttendanceTrend(snapshot.attendance, employees).map((row) => ({ day: row.day, present: row.present, absent: row.absent })),
    departmentStrength: departments.map((row) => ({ department: row.department, count: row.count })),
    payrollTrend: buildPayrollTrend(snapshot.payroll, employees).map((row) => ({ month: row.month, payroll: row.payroll })),
    alerts: buildCompanyAlerts({ company, employees, leaves: snapshot.leaves, attendanceSummary: today }),
    recentActivities: buildActivityRows([...snapshot.activities, ...snapshot.announcements], 'HR'),
    upcomingHolidays: upcomingHolidays(snapshot.holidays),
    currentMonthLabel: currentMonthLabel()
  }
}

const managerTeam = (employees = [], manager = {}) => {
  const managerKeys = [manager.id, manager.userId, manager.email, manager.name].map((value) => normalizeText(value)).filter(Boolean)
  const assigned = employees.filter((employee) => {
    const values = [employee.managerId, employee.assignedManagerId, employee.reportingManagerId, employee.managerEmail, employee.managerName].map((value) => normalizeText(value))
    return managerKeys.some((key) => values.includes(key))
  })
  return assigned.length ? assigned : employees
}

export const getManagerDashboard = async (actorUserId, context = {}) => {
  const user = await getUserContext(actorUserId)
  const company = context.company || await getPrimaryCompanyForUser(user)
  const { snapshot, employees } = await getCompanyPeople(company._id, context.tenantDb)
  const manager = normalizePerson(user, 'manager')
  const team = managerTeam(employees, manager)
  const today = attendanceForDate(snapshot.attendance.filter((row) => team.some((person) => personMatches(row, person))), team)
  const teamLeaves = snapshot.leaves.filter((row) => team.some((person) => personMatches(row, person)))
  const leaveCounts = leaveStatusCounts(teamLeaves)
  const activeTasks = snapshot.tasks.filter((task) => ['active', 'in-progress', 'in_progress', 'open'].includes(lowerStatus(task.status))).length
  const completedTasks = snapshot.tasks.filter((task) => ['completed', 'done', 'closed'].includes(lowerStatus(task.status))).length
  const overdueTasks = snapshot.tasks.filter((task) => lowerStatus(task.status) === 'overdue' || (task.dueDate && safeDate(task.dueDate) < startOfDay() && !['completed', 'done', 'closed'].includes(lowerStatus(task.status)))).length
  const performanceRows = snapshot.performance.filter((row) => team.some((person) => personMatches(row, person)))
  const averageTeamPerformance = performanceRows.length
    ? Number((performanceRows.reduce((sum, row) => sum + numberValue(row.rating ?? row.score ?? row.averageScore), 0) / performanceRows.length).toFixed(1))
    : 0

  const taskStatusChart = [
    { status: 'active', count: activeTasks },
    { status: 'completed', count: completedTasks },
    { status: 'overdue', count: overdueTasks }
  ].filter((row) => row.count > 0)

  return {
    profile: { name: user.name, role: user.role },
    cards: {
      totalTeamMembers: team.length,
      presentToday: today.present,
      absentToday: today.absent,
      pendingLeaveRequests: leaveCounts.pending,
      activeTasks,
      completedTasks,
      overdueTasks,
      averageTeamPerformance
    },
    stats: {
      teamSize: team.length,
      openRequests: leaveCounts.pending
    },
    taskStatusChart,
    pendingLeaveRequestsPreview: mapLeavePreview(teamLeaves.filter((leave) => isPendingStatus(leave.status)), team),
    todayAttendancePreview: mapAttendancePreview(snapshot.attendance.filter((row) => team.some((person) => personMatches(row, person))), team),
    teamPerformanceSummary: team.map((person) => {
      const reviews = performanceRows.filter((row) => personMatches(row, person))
      const averageScore = reviews.length
        ? Number((reviews.reduce((sum, row) => sum + numberValue(row.rating ?? row.score ?? row.averageScore), 0) / reviews.length).toFixed(1))
        : 0
      return { employeeId: person.id, employeeName: person.name, averageScore, reviews: reviews.length }
    }),
    recentActivities: buildActivityRows([...snapshot.activities, ...snapshot.tasks], 'Manager'),
    leaveBalance: buildLeaveBalance(snapshot.leaves, manager),
    notifications: snapshot.notifications.slice(0, 6).map((item, index) => ({
      id: toId(item._id || item.id) || `notification-${index + 1}`,
      title: item.title || item.subject || 'Notification',
      message: item.message || item.description || ''
    })),
    upcomingHolidays: upcomingHolidays(snapshot.holidays),
    currentMonthLabel: currentMonthLabel()
  }
}

export const getManagerRecentActivities = async (actorUserId, context = {}) => {
  const dashboard = await getManagerDashboard(actorUserId, context)
  return { items: dashboard.recentActivities }
}

export const getEmployeeDashboard = async (actorUserId, context = {}) => {
  const user = await getUserContext(actorUserId)
  const company = context.company || await getPrimaryCompanyForUser(user)
  const snapshot = await getTenantSnapshot(company._id, context.tenantDb)
  const person = normalizePerson(user, 'employee')
  const personalAttendance = recordsForPerson(snapshot.attendance, person)
  const todayAttendance = mapAttendancePreview(personalAttendance.filter((row) => dateKey(row.date || row.createdAt) === dateKey()), [person])[0] || {
    id: 'today',
    employeeName: user.name,
    status: 'absent',
    checkIn: '',
    checkOut: '',
    workingHours: 0
  }
  const personalLeaves = recordsForPerson(snapshot.leaves, person)
  const monthStartKey = monthKey()
  const monthRows = personalAttendance.filter((row) => monthKey(row.date || row.createdAt) === monthStartKey)
  const presentDays = monthRows.filter((row) => isPresentStatus(row.status)).length
  const absentDays = monthRows.filter((row) => isAbsentStatus(row.status)).length

  return {
    profile: { name: user.name, role: user.role, email: user.email },
    todayAttendanceStatus: todayAttendance,
    thisMonthAttendanceSummary: {
      presentDays,
      absentDays,
      totalMarkedDays: monthRows.length
    },
    leaveBalance: buildLeaveBalance(snapshot.leaves, person),
    pendingLeaveRequests: personalLeaves.filter((leave) => isPendingStatus(leave.status)).length,
    notifications: [...snapshot.notifications, ...snapshot.announcements].slice(0, 6).map((item, index) => ({
      id: toId(item._id || item.id) || `notification-${index + 1}`,
      title: item.title || item.subject || 'Notification',
      message: item.message || item.description || ''
    })),
    upcomingHolidays: upcomingHolidays(snapshot.holidays),
    currentMonthLabel: currentMonthLabel()
  }
}
