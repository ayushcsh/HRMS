import mongoose from 'mongoose'
import { User } from '../../models/user.model.js'
import { getFeatureFlags } from '../feature-management/featureManagement.service.js'

const ATTENDANCE_COLLECTION = 'attendance'
const VALID_STATUSES = new Set(['present', 'absent', 'late', 'half-day', 'half_day', 'wfh', 'work_from_home', 'leave', 'on_leave', 'holiday', 'missed'])
const ROSTER_COLLECTIONS = [
  { collection: 'employees', role: 'employee' },
  { collection: 'employee_profiles', role: 'employee' },
  { collection: 'managers', role: 'manager' },
  { collection: 'manager_profiles', role: 'manager' },
  { collection: 'hrUsers', role: 'hr' },
  { collection: 'hrs', role: 'hr' },
  { collection: 'hr_profiles', role: 'hr' }
]
const ensuredTenantIndexes = new Set()

const createError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode })

const normalizeText = (value = '') => String(value || '').trim()
const normalizeLower = (value = '') => normalizeText(value).toLowerCase()

const normalizeDateKey = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10)
  return date.toISOString().slice(0, 10)
}

const normalizeStatus = (value = 'present') => {
  const status = normalizeLower(value || 'present')
  if (!status) return 'present'
  if (VALID_STATUSES.has(status)) return status
  return 'present'
}

const normalizeAction = (value = '') => normalizeLower(value)

const toObjectId = (value) => {
  const id = normalizeText(value)
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null
}

const toPlainPerson = (person = {}) => ({
  ...person,
  id: String(person.id || person.userId || person.sourceId || ''),
  _id: String(person._id || person.id || person.userId || person.sourceId || '')
})

const toPlainAttendance = (doc) => {
  if (!doc) return null
  const item = typeof doc.toObject === 'function' ? doc.toObject() : doc
  return {
    ...item,
    id: String(item._id),
    _id: String(item._id)
  }
}

const ensureIndexes = async (tenantDb) => {
  const key = `${tenantDb.databaseName}.${ATTENDANCE_COLLECTION}`
  if (ensuredTenantIndexes.has(key)) return

  const collection = tenantDb.collection(ATTENDANCE_COLLECTION)
  await Promise.all([
    collection.createIndex({ companyId: 1, dateKey: 1, sourceCollection: 1, sourceId: 1 }, { unique: true }),
    collection.createIndex({ companyId: 1, personRole: 1, dateKey: 1 }),
    collection.createIndex({ companyId: 1, status: 1, dateKey: 1 }),
    collection.createIndex({ companyId: 1, createdAt: -1 })
  ])
  ensuredTenantIndexes.add(key)
}

const getAttendanceCollection = async (tenantDb) => {
  await ensureIndexes(tenantDb)
  return tenantDb.collection(ATTENDANCE_COLLECTION)
}

const assertAttendanceEnabled = async (companyId) => {
  const flags = await getFeatureFlags(companyId)
  const enabled = Boolean(flags?.data?.value?.attendance)
  if (!enabled) {
    throw createError('Attendance is disabled for this company', 403)
  }
}

const normalizePerson = (person = {}, role = '', sourceCollection = '') => {
  const id = normalizeText(person._id || person.id || person.userId || person.sourceId)
  const email = normalizeLower(person.email || person.loginEmail)
  const employeeCode = normalizeText(person.employeeCode || person.employeeId)
  return {
    id,
    _id: id,
    userId: normalizeText(person.userId || person._id || person.id || ''),
    sourceId: normalizeText(person.sourceId || person._id || person.id || person.userId || ''),
    sourceCollection,
    employeeId: normalizeText(person.employeeId || person.employeeCode || person.employeeId || person.userId || person._id || person.id),
    role: normalizeLower(person.role || role),
    name: normalizeText(person.name || person.employeeName || person.fullName || '-') || '-',
    email,
    employeeCode,
    designation: normalizeText(person.designation || person.roleTitle || person.jobTitle || ''),
    department: normalizeText(person.department || person.departmentName || ''),
    departmentName: normalizeText(person.departmentName || person.department || ''),
    departmentId: normalizeText(person.departmentId || ''),
    status: normalizeLower(person.status || 'active'),
    joiningDate: person.joiningDate || person.createdAt || null,
    createdAt: person.createdAt || person.joiningDate || null,
    updatedAt: person.updatedAt || person.createdAt || null
  }
}

const mergePeople = (items = []) => {
  const merged = new Map()
  for (const person of items) {
    const normalized = toPlainPerson(person)
    const key = normalized.email || normalized.userId || normalized.sourceId || normalized.employeeCode
    if (!key) continue
    merged.set(key, { ...(merged.get(key) || {}), ...normalized })
  }
  return [...merged.values()]
}

const fetchTenantDocs = async (tenantDb, collection, { query = {}, projection = {} } = {}) => {
  try {
    return await tenantDb.collection(collection).find(query, { projection }).toArray()
  } catch (_error) {
    return []
  }
}

const getRosterPeople = async ({ tenantDb, company }) => {
  const companyUsers = await User.find({
    $or: [
      { companyId: company?._id },
      { companyIds: company?._id }
    ]
  }).sort({ createdAt: -1 }).lean()

  const tenantPeople = await Promise.all(
    ROSTER_COLLECTIONS.map(async ({ collection, role }) => {
      const rows = await fetchTenantDocs(tenantDb, collection, {
        projection: {
          name: 1,
          fullName: 1,
          employeeName: 1,
          email: 1,
          loginEmail: 1,
          employeeCode: 1,
          employeeId: 1,
          designation: 1,
          roleTitle: 1,
          jobTitle: 1,
          department: 1,
          departmentName: 1,
          departmentId: 1,
          status: 1,
          joiningDate: 1,
          createdAt: 1,
          updatedAt: 1,
          userId: 1
        }
      })
      return rows.map((row) => normalizePerson(row, role, collection))
    })
  )

  const globalPeople = companyUsers
    .filter((user) => ['admin', 'hr', 'manager', 'employee'].includes(normalizeLower(user.role)))
    .map((user) => normalizePerson(user, user.role, 'users'))

  return mergePeople([...globalPeople, ...tenantPeople.flat()])
}

const buildAttendanceKey = (companyId, sourceCollection, sourceId, dateKey) => ({
  companyId: toObjectId(companyId),
  sourceCollection,
  sourceId,
  dateKey
})

const parseClockValue = (value, dateKey) => {
  if (!value) return null
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  const text = normalizeText(value)
  if (!text) return null
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(text)) {
    return new Date(`${dateKey}T${text.length === 5 ? `${text}:00` : text}.000Z`)
  }
  const parsed = new Date(text)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const computeWorkingHours = (checkIn, checkOut) => {
  if (!checkIn || !checkOut) return 0
  const diff = checkOut.getTime() - checkIn.getTime()
  if (!Number.isFinite(diff) || diff < 0) return 0
  return Math.round((diff / 36e5) * 100) / 100
}

const getAttendanceRosterMap = async (context) => {
  const people = await getRosterPeople(context)
  const roster = new Map()
  for (const person of people) {
    const key = person.email || person.userId || person.sourceId || person.employeeCode
    if (!key) continue
    roster.set(key, person)
  }
  return [...roster.values()]
}

const getCurrentRosterPerson = async (context) => {
  const roster = await getAttendanceRosterMap(context)
  const currentUserId = normalizeText(context.authUser?.id)
  const currentEmail = normalizeLower(context.authUser?.email)
  return roster.find((person) =>
    (currentUserId && [person.id, person.userId, person.sourceId].includes(currentUserId)) ||
    (currentEmail && person.email === currentEmail)
  ) || null
}

const summarizeAttendanceRecords = (records = []) => {
  const summary = {
    total: records.length,
    present: 0,
    absent: 0,
    halfDay: 0,
    late: 0,
    leave: 0,
    workingHours: 0
  }

  for (const record of records) {
    const status = normalizeStatus(record.status)
    if (status === 'present' || status === 'wfh' || status === 'work_from_home') summary.present += 1
    else if (status === 'late') summary.late += 1
    else if (status === 'half-day' || status === 'half_day') summary.halfDay += 1
    else if (status === 'leave' || status === 'on_leave') summary.leave += 1
    else if (status === 'absent' || status === 'holiday' || status === 'missed') summary.absent += 1

    summary.workingHours += Number(record.workingHours || 0)
  }

  summary.workingHours = Math.round(summary.workingHours * 100) / 100
  return summary
}

const getAttendanceRecordMap = (records = []) => {
  const map = new Map()
  for (const record of records) {
    const key = `${normalizeText(record.sourceCollection)}:${normalizeText(record.sourceId)}:${normalizeText(record.dateKey)}`
    map.set(key, record)
  }
  return map
}

const resolveRosterPerson = async (context, body = {}, { allowAll = false } = {}) => {
  const roster = await getAttendanceRosterMap(context)
  const requestedId = normalizeText(body.personId || body.employeeId || body.userId || body.sourceId || body.id)
  const requestedEmail = normalizeLower(body.email || '')
  const requestedCode = normalizeText(body.employeeCode || '')
  const requestedCollection = normalizeText(body.sourceCollection || '')
  const requestedRole = normalizeLower(body.personRole || body.role || '')

  if (requestedCollection && requestedId) {
    const direct = roster.find((person) =>
      normalizeLower(person.sourceCollection) === requestedCollection &&
      (person.sourceId === requestedId || person.id === requestedId || person.userId === requestedId)
    )
    if (direct) return direct
  }

  const matched = roster.find((person) =>
    (requestedId && [person.id, person.userId, person.sourceId, person.employeeId, person.employeeCode].includes(requestedId)) ||
    (requestedEmail && person.email === requestedEmail) ||
    (requestedCode && normalizeText(person.employeeCode).toLowerCase() === requestedCode.toLowerCase()) ||
    (requestedRole && requestedId && person.role === requestedRole)
  )

  if (matched) return matched

  const currentUser = await getCurrentRosterPerson(context)
  if (currentUser && !requestedId && !requestedEmail && !requestedCode && !requestedCollection) {
    return currentUser
  }

  if (allowAll) return null
  throw createError('Person not found in current company roster', 404)
}

const normalizeAttendanceDocument = (doc = {}) => ({
  companyId: doc.companyId ? String(doc.companyId) : '',
  sourceCollection: normalizeText(doc.sourceCollection),
  sourceId: normalizeText(doc.sourceId),
  personId: normalizeText(doc.personId || doc.sourceId),
  personRole: normalizeLower(doc.personRole || doc.role),
  employeeId: normalizeText(doc.employeeId || doc.sourceId || doc.personId),
  employeeCode: normalizeText(doc.employeeCode),
  name: normalizeText(doc.name),
  employeeName: normalizeText(doc.employeeName || doc.name),
  email: normalizeLower(doc.email),
  department: normalizeText(doc.department),
  departmentName: normalizeText(doc.departmentName || doc.department),
  departmentId: normalizeText(doc.departmentId),
  status: normalizeStatus(doc.status),
  dateKey: normalizeText(doc.dateKey || normalizeDateKey(doc.date || doc.attendanceDate || doc.createdAt)),
  date: doc.date || doc.attendanceDate || null,
  checkIn: doc.checkIn || null,
  checkOut: doc.checkOut || null,
  workingHours: Number(doc.workingHours || 0),
  remarks: normalizeText(doc.remarks),
  createdAt: doc.createdAt || null,
  updatedAt: doc.updatedAt || null,
  source: normalizeText(doc.source || 'manual')
})

export const listAttendanceRoster = async (context, query = {}) => {
  await assertAttendanceEnabled(context.company?._id)
  const roster = await getAttendanceRosterMap(context)
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(1000, Math.max(1, Number(query.limit) || 1000))
  const dateKey = normalizeDateKey(query.date || new Date())
  const roleFilter = normalizeLower(query.role || 'all')
  const departmentFilter = normalizeLower(query.departmentId || query.department || 'all')
  const statusFilter = normalizeLower(query.status || 'all')
  const searchQuery = normalizeLower(query.search || '').trim()

  const attendanceCollection = await getAttendanceCollection(context.tenantDb)
  const records = await attendanceCollection.find({
    companyId: toObjectId(context.company?._id),
    dateKey
  }).toArray()
  const recordMap = getAttendanceRecordMap(records)

  const filtered = roster.filter((person) => {
    if (roleFilter !== 'all' && person.role !== roleFilter) return false
    if (
      departmentFilter !== 'all' &&
      normalizeLower(person.department) !== departmentFilter &&
      normalizeLower(person.departmentName) !== departmentFilter &&
      normalizeLower(person.departmentId) !== departmentFilter
    ) return false
    if (statusFilter !== 'all' && person.status !== statusFilter) return false
    if (!searchQuery) return true
    const text = normalizeLower([
      person.name,
      person.employeeCode,
      person.email,
      person.department,
      person.departmentId,
      person.role,
      person.status,
      person.sourceCollection,
      person.sourceId
    ].filter(Boolean).join(' '))
    return text.includes(searchQuery)
  })

  const total = filtered.length
  const items = filtered.slice((page - 1) * limit, ((page - 1) * limit) + limit).map((person) => {
    const key = `${normalizeText(person.sourceCollection)}:${normalizeText(person.sourceId)}:${dateKey}`
    const record = recordMap.get(key)
    return {
      ...person,
      attendanceId: record?._id ? String(record._id) : '',
      attendanceStatus: record?.status || 'not_marked',
      attendanceDate: record?.date || null,
      checkIn: record?.checkIn || '',
      checkOut: record?.checkOut || '',
      workingHours: Number(record?.workingHours || 0),
      remarks: record?.remarks || ''
    }
  })

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  }
}

export const listAttendanceRecords = async (context, query = {}) => {
  await assertAttendanceEnabled(context.company?._id)
  const attendanceCollection = await getAttendanceCollection(context.tenantDb)
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(200, Math.max(1, Number(query.limit) || 25))
  const mongoQuery = {
    companyId: toObjectId(context.company?._id)
  }

  const dateKey = normalizeText(query.dateKey || query.date || '')
  if (dateKey) mongoQuery.dateKey = dateKey

  const month = normalizeText(query.month || '')
  const year = normalizeText(query.year || '')
  if (!dateKey && month && year) {
    mongoQuery.dateKey = { $regex: `^${year}-${month.padStart(2, '0')}` }
  }

  const status = normalizeLower(query.status || '')
  if (status && status !== 'all') mongoQuery.status = status

  const role = normalizeLower(query.role || '')
  if (role && role !== 'all') mongoQuery.personRole = role

  const sourceCollection = normalizeText(query.sourceCollection || '')
  if (sourceCollection && sourceCollection !== 'all') mongoQuery.sourceCollection = sourceCollection

  const personId = normalizeText(query.personId || query.employeeId || query.sourceId || '')
  const andClauses = []
  if (personId && normalizeLower(personId) !== 'all') {
    andClauses.push({ $or: [
      { personId },
      { sourceId: personId },
      { employeeId: personId },
      { userId: personId }
    ] })
  }

  const departmentId = normalizeText(query.departmentId || query.department || '')
  if (departmentId && departmentId !== 'all') {
    andClauses.push({ $or: [
      { departmentId },
      { department: departmentId },
      { departmentName: departmentId }
    ] })
  }

  const search = normalizeLower(query.search || '')
  if (search) {
    andClauses.push({ $or: [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { employeeCode: { $regex: search, $options: 'i' } },
      { employeeId: { $regex: search, $options: 'i' } },
      { department: { $regex: search, $options: 'i' } },
      { departmentName: { $regex: search, $options: 'i' } },
      { departmentId: { $regex: search, $options: 'i' } }
    ] })
  }

  if (andClauses.length > 0) mongoQuery.$and = andClauses

  const [items, total] = await Promise.all([
    attendanceCollection.find(mongoQuery).sort({ dateKey: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    attendanceCollection.countDocuments(mongoQuery)
  ])

  return {
    items: items.map((item) => normalizeAttendanceDocument(item)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  }
}

export const getTodayAttendanceSummary = async (context, query = {}) => {
  const todayDateKey = normalizeDateKey(query.date || new Date())
  const { items } = await listAttendanceRecords(context, { ...query, dateKey: todayDateKey, page: 1, limit: 200 })
  return {
    data: items,
    summary: summarizeAttendanceRecords(items)
  }
}

export const getMonthlyAttendanceSummary = async (context, query = {}) => {
  const month = normalizeText(query.month || String(new Date().getMonth() + 1).padStart(2, '0'))
  const year = normalizeText(query.year || String(new Date().getFullYear()))
  const { items } = await listAttendanceRecords(context, { ...query, month, year, page: 1, limit: 500 })
  return {
    data: {
      records: items,
      summary: summarizeAttendanceRecords(items)
    }
  }
}

export const getAttendanceRecordById = async (context, id) => {
  await assertAttendanceEnabled(context.company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) {
    throw createError('Invalid attendance id', 400)
  }

  const attendanceCollection = await getAttendanceCollection(context.tenantDb)
  const record = await attendanceCollection.findOne({
    _id: lookupId,
    companyId: toObjectId(context.company?._id)
  })
  if (!record) {
    throw createError('Attendance record not found', 404)
  }

  const item = normalizeAttendanceDocument(record)
  return { item, data: item }
}

export const getMyTodayAttendance = async (context) => {
  await assertAttendanceEnabled(context.company?._id)
  const rosterPerson = await getCurrentRosterPerson(context)
  if (!rosterPerson) {
    return { data: null }
  }

  const attendanceCollection = await getAttendanceCollection(context.tenantDb)
  const dateKey = normalizeDateKey(new Date())
  const record = await attendanceCollection.findOne({
    companyId: toObjectId(context.company?._id),
    sourceCollection: rosterPerson.sourceCollection,
    sourceId: rosterPerson.sourceId,
    dateKey
  })

  return { data: record ? normalizeAttendanceDocument(record) : null }
}

export const markAttendance = async (context, body = {}) => {
  await assertAttendanceEnabled(context.company?._id)
  const attendanceCollection = await getAttendanceCollection(context.tenantDb)
  const actorRole = normalizeLower(context.authUser?.role)
  const rosterPerson = await resolveRosterPerson(context, body, { allowAll: false })

  if (!rosterPerson) {
    throw createError('Person not found in current company roster', 404)
  }

  const isSelfTarget = Boolean(
    rosterPerson.email && rosterPerson.email === normalizeLower(context.authUser?.email)
  ) || Boolean(
    rosterPerson.userId && rosterPerson.userId === normalizeText(context.authUser?.id)
  )

  if (!isSelfTarget && !['admin', 'hr'].includes(actorRole)) {
    throw createError('You can only mark attendance for your own profile', 403)
  }

  const dateKey = normalizeDateKey(body.date || body.attendanceDate || new Date())
  const action = normalizeAction(body.action)
  const checkIn = parseClockValue(body.checkIn, dateKey) || (action === 'check_in' ? new Date() : null)
  const checkOut = parseClockValue(body.checkOut, dateKey) || (action === 'check_out' ? new Date() : null)
  const status = normalizeStatus(body.status || (action === 'check_out' ? 'present' : action === 'check_in' ? 'present' : 'present'))

  const existing = await attendanceCollection.findOne({
    ...buildAttendanceKey(context.company?._id, rosterPerson.sourceCollection, rosterPerson.sourceId, dateKey)
  })

  const nextRecord = {
    companyId: toObjectId(context.company?._id),
    sourceCollection: rosterPerson.sourceCollection,
    sourceId: rosterPerson.sourceId,
    personId: rosterPerson.sourceId,
    personRole: rosterPerson.role,
    userId: rosterPerson.userId || '',
    employeeId: rosterPerson.sourceId,
    employeeCode: rosterPerson.employeeCode || '',
    name: rosterPerson.name || '',
    email: rosterPerson.email || '',
    designation: rosterPerson.designation || '',
    department: rosterPerson.department || '',
    departmentId: rosterPerson.departmentId || '',
    dateKey,
    date: new Date(`${dateKey}T00:00:00.000Z`),
    status,
    source: normalizeText(body.source || 'manual'),
    remarks: normalizeText(body.remarks || ''),
    checkIn: checkIn || existing?.checkIn || null,
    checkOut: checkOut || existing?.checkOut || null,
    updatedAt: new Date()
  }
  nextRecord.workingHours = computeWorkingHours(nextRecord.checkIn, nextRecord.checkOut)

  if (existing) {
    await attendanceCollection.updateOne(
      { _id: existing._id },
      { $set: nextRecord }
    )
  } else {
    await attendanceCollection.insertOne({
      ...nextRecord,
      createdAt: new Date()
    })
  }

  const fresh = await attendanceCollection.findOne({
    ...buildAttendanceKey(context.company?._id, rosterPerson.sourceCollection, rosterPerson.sourceId, dateKey)
  })
  return {
    item: normalizeAttendanceDocument(fresh),
    data: normalizeAttendanceDocument(fresh),
    message: existing ? 'Attendance updated successfully' : 'Attendance marked successfully'
  }
}

export const resetTodayAttendance = async (context) => {
  await assertAttendanceEnabled(context.company?._id)
  const rosterPerson = await getCurrentRosterPerson(context)
  if (!rosterPerson) {
    throw createError('Current user attendance profile not found', 404)
  }

  const attendanceCollection = await getAttendanceCollection(context.tenantDb)
  const dateKey = normalizeDateKey(new Date())
  const existing = await attendanceCollection.findOne({
    companyId: toObjectId(context.company?._id),
    sourceCollection: rosterPerson.sourceCollection,
    sourceId: rosterPerson.sourceId,
    dateKey
  })

  if (existing) {
    await attendanceCollection.deleteOne({ _id: existing._id })
  }

  return {
    data: existing ? normalizeAttendanceDocument(existing) : null,
    message: 'Today attendance reset successfully'
  }
}

export const updateAttendanceRecord = async (context, id, body = {}) => {
  await assertAttendanceEnabled(context.company?._id)
  const actorRole = normalizeLower(context.authUser?.role)
  if (!['admin', 'hr'].includes(actorRole)) {
    throw createError('Only admin or HR can edit attendance records', 403)
  }

  const lookupId = toObjectId(id)
  if (!lookupId) {
    throw createError('Invalid attendance id', 400)
  }

  const attendanceCollection = await getAttendanceCollection(context.tenantDb)
  const existing = await attendanceCollection.findOne({
    _id: lookupId,
    companyId: toObjectId(context.company?._id)
  })
  if (!existing) {
    throw createError('Attendance record not found', 404)
  }

  const dateKey = normalizeDateKey(body.date || body.attendanceDate || existing.dateKey || new Date())
  const checkIn = body.checkIn !== undefined ? parseClockValue(body.checkIn, dateKey) : existing.checkIn
  const checkOut = body.checkOut !== undefined ? parseClockValue(body.checkOut, dateKey) : existing.checkOut
  const status = body.status !== undefined ? normalizeStatus(body.status) : existing.status

  const patch = {
    status,
    dateKey,
    date: new Date(`${dateKey}T00:00:00.000Z`),
    remarks: body.remarks !== undefined ? normalizeText(body.remarks) : existing.remarks,
    checkIn,
    checkOut,
    workingHours: computeWorkingHours(checkIn, checkOut),
    updatedAt: new Date()
  }

  await attendanceCollection.updateOne({ _id: existing._id }, { $set: patch })
  const fresh = await attendanceCollection.findOne({ _id: existing._id })
  return {
    item: normalizeAttendanceDocument(fresh),
    data: normalizeAttendanceDocument(fresh),
    message: 'Attendance record updated successfully'
  }
}

export const deleteAttendanceRecord = async (context, id) => {
  await assertAttendanceEnabled(context.company?._id)
  const actorRole = normalizeLower(context.authUser?.role)
  if (!['admin', 'hr'].includes(actorRole)) {
    throw createError('Only admin or HR can delete attendance records', 403)
  }

  const lookupId = toObjectId(id)
  if (!lookupId) {
    throw createError('Invalid attendance id', 400)
  }

  const attendanceCollection = await getAttendanceCollection(context.tenantDb)
  const existing = await attendanceCollection.findOne({
    _id: lookupId,
    companyId: toObjectId(context.company?._id)
  })
  if (!existing) {
    throw createError('Attendance record not found', 404)
  }

  await attendanceCollection.deleteOne({ _id: existing._id })
  const item = normalizeAttendanceDocument(existing)
  return {
    item,
    data: item,
    message: 'Attendance record deleted successfully'
  }
}
