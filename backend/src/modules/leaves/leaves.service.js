import mongoose from 'mongoose'
import { User } from '../../models/user.model.js'
import { getFeatureFlags } from '../feature-management/featureManagement.service.js'

const LEAVE_COLLECTION = 'leaves'
const LEAVE_POLICY_COLLECTION = 'leave_policies'
const VALID_STATUSES = new Set(['pending', 'approved', 'rejected', 'cancelled'])
const VALID_LEAVE_TYPES = new Set(['casual', 'sick', 'earned', 'work-from-home'])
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

const DEFAULT_LEAVE_POLICY = { casual: 12, sick: 12, earned: 15 }

const createError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode })

const normalizeText = (value = '') => String(value || '').trim()
const normalizeLower = (value = '') => normalizeText(value).toLowerCase()

const toObjectId = (value) => {
  const id = normalizeText(value)
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null
}

const toDateOrNull = (value) => {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const text = normalizeText(value)
  if (!text) return null
  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? null : date
}

const dateOnlyKey = (value) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString().slice(0, 10)
}

const startOfUtcDay = (value) => {
  const key = dateOnlyKey(value)
  if (!key) return null
  return new Date(`${key}T00:00:00.000Z`)
}

const computeInclusiveDays = (start, end) => {
  const from = startOfUtcDay(start)
  const to = startOfUtcDay(end || start)
  if (!from || !to || to < from) return 0
  return Math.floor((to.getTime() - from.getTime()) / 86400000) + 1
}

const normalizeStatus = (value = 'pending') => {
  const status = normalizeLower(value || 'pending')
  return VALID_STATUSES.has(status) ? status : 'pending'
}

const normalizeLeaveType = (value = 'casual') => {
  const text = normalizeLower(value).replace(/\s+/g, '-').replace(/_/g, '-')
  if (text === 'wfh') return 'work-from-home'
  if (text === 'work-from-home' || text === 'casual' || text === 'sick' || text === 'earned') return text
  return 'casual'
}

const getActorRole = (context = {}) => normalizeLower(context.authUser?.role)

const isPrivilegedActor = (context = {}) => ['admin', 'hr'].includes(getActorRole(context))

const isReviewerActor = (context = {}) => ['admin', 'hr', 'manager'].includes(getActorRole(context))

const normalizePolicy = (value = {}) => ({
  casual: Math.max(0, Number(value.casual ?? DEFAULT_LEAVE_POLICY.casual) || 0),
  sick: Math.max(0, Number(value.sick ?? DEFAULT_LEAVE_POLICY.sick) || 0),
  earned: Math.max(0, Number(value.earned ?? DEFAULT_LEAVE_POLICY.earned) || 0)
})

const toPlainLeave = (doc) => {
  if (!doc) return null
  const item = typeof doc.toObject === 'function' ? doc.toObject() : doc
  return {
    ...item,
    id: String(item._id),
    _id: String(item._id)
  }
}

const toPlainPolicy = (doc, companyId = '') => {
  if (!doc) return null
  const item = typeof doc.toObject === 'function' ? doc.toObject() : doc
  const policy = normalizePolicy({
    casual: item.casual,
    sick: item.sick,
    earned: item.earned
  })
  return {
    id: String(item._id),
    _id: String(item._id),
    companyId: String(item.companyId || companyId || ''),
    ...policy,
    updatedAt: item.updatedAt || null,
    createdAt: item.createdAt || null
  }
}

const ensureIndexes = async (tenantDb) => {
  const key = `${tenantDb.databaseName}.${LEAVE_COLLECTION}`
  if (ensuredTenantIndexes.has(key)) return

  const leaveCollection = tenantDb.collection(LEAVE_COLLECTION)
  const policyCollection = tenantDb.collection(LEAVE_POLICY_COLLECTION)
  await Promise.all([
    leaveCollection.createIndex({ companyId: 1, status: 1, startDate: -1 }),
    leaveCollection.createIndex({ companyId: 1, employeeId: 1, createdAt: -1 }),
    leaveCollection.createIndex({ companyId: 1, sourceCollection: 1, sourceId: 1, startDate: -1 }),
    leaveCollection.createIndex({ companyId: 1, createdAt: -1 }),
    policyCollection.createIndex({ companyId: 1 }, { unique: true, sparse: true })
  ])
  ensuredTenantIndexes.add(key)
}

const getLeaveCollection = async (tenantDb) => {
  await ensureIndexes(tenantDb)
  return tenantDb.collection(LEAVE_COLLECTION)
}

const getLeavePolicyCollection = async (tenantDb) => {
  await ensureIndexes(tenantDb)
  return tenantDb.collection(LEAVE_POLICY_COLLECTION)
}

const assertLeaveManagementEnabled = async (companyId) => {
  const flags = await getFeatureFlags(companyId)
  const enabled = Boolean(flags?.data?.value?.leave_management)
  if (!enabled) {
    throw createError('Leave management is disabled for this company', 403)
  }
}

const normalizePerson = (person = {}, role = '', sourceCollection = '') => {
  const id = normalizeText(person._id || person.id || person.userId || person.sourceId)
  const employeeId = normalizeText(person.employeeId || person.employeeCode || person.employeeId || person.userId || person._id || person.id)
  const email = normalizeLower(person.email || person.loginEmail)
  return {
    id,
    _id: id,
    userId: normalizeText(person.userId || person._id || person.id || ''),
    sourceId: normalizeText(person.sourceId || person._id || person.id || person.userId || ''),
    sourceCollection,
    employeeId,
    employeeCode: normalizeText(person.employeeCode || person.employeeId || employeeId),
    role: normalizeLower(person.role || role),
    name: normalizeText(person.name || person.employeeName || person.fullName || '-') || '-',
    email,
    designation: normalizeText(person.designation || person.roleTitle || person.jobTitle || ''),
    department: normalizeText(person.department || person.departmentName || ''),
    departmentId: normalizeText(person.departmentId || ''),
    status: normalizeLower(person.status || 'active'),
    joiningDate: person.joiningDate || person.createdAt || null
  }
}

const mergePeople = (items = []) => {
  const merged = new Map()
  for (const person of items) {
    const key = normalizeLower(person.email || person.userId || person.sourceId || person.employeeCode || person.employeeId)
    if (!key) continue
    merged.set(key, { ...(merged.get(key) || {}), ...person })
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

const getAttendanceRecordQuery = (person = {}, dateKey = '') => ({
  $or: [
    { employeeId: person.employeeId },
    { personId: person.id },
    { sourceId: person.sourceId },
    { email: person.email },
    { userId: person.userId }
  ],
  ...(dateKey ? { $or: [
    { employeeId: person.employeeId },
    { personId: person.id },
    { sourceId: person.sourceId },
    { email: person.email },
    { userId: person.userId }
  ] } : {})
})

const getCurrentRosterPerson = async (context) => {
  const roster = await getRosterPeople(context)
  const currentUserId = normalizeText(context.authUser?.id)
  const currentEmail = normalizeLower(context.authUser?.email)
  return roster.find((person) =>
    (currentUserId && [person.id, person.userId, person.sourceId].includes(currentUserId)) ||
    (currentEmail && person.email === currentEmail)
  ) || null
}

const getOwnLeaveIdentityQuery = (person = {}) => ({
  $or: [
    { employeeId: person.employeeId },
    { employeeCode: person.employeeCode },
    { personId: person.id },
    { sourceId: person.sourceId },
    { userId: person.userId },
    { employeeEmail: person.email },
    { email: person.email }
  ].filter((item) => Object.values(item)[0])
})

const isOwnLeaveRecord = async (context, leave = {}) => {
  const person = await getCurrentRosterPerson(context)
  if (!person) return false
  const ownIds = new Set([person.id, person.userId, person.sourceId, person.employeeId, person.employeeCode].filter(Boolean))
  const ownEmails = new Set([person.email].filter(Boolean))
  return ownIds.has(normalizeText(leave.personId)) ||
    ownIds.has(normalizeText(leave.sourceId)) ||
    ownIds.has(normalizeText(leave.employeeId)) ||
    ownIds.has(normalizeText(leave.employeeCode)) ||
    ownEmails.has(normalizeLower(leave.employeeEmail || leave.email))
}

const assertCanReadLeave = async (context, leave = {}) => {
  if (isReviewerActor(context)) return
  const isOwn = await isOwnLeaveRecord(context, leave)
  if (!isOwn) throw createError('You can only access your own leave requests', 403)
}

const assertCanWritePolicy = (context = {}) => {
  if (!isPrivilegedActor(context)) {
    throw createError('Only admin or HR can manage leave policy', 403)
  }
}

const assertCanReviewLeave = (context = {}) => {
  if (!isReviewerActor(context)) {
    throw createError('Only admin, HR or manager can review leave requests', 403)
  }
}

const assertCanReviewLeaveRecord = async (context = {}, leave = {}) => {
  assertCanReviewLeave(context)
  if (getActorRole(context) === 'admin') return

  try {
    await assertCanReadLeave(context, leave)
    throw createError('Your leave request must be reviewed by company admin', 403)
  } catch (error) {
    if (error?.statusCode === 403 && error?.message === 'Your leave request must be reviewed by company admin') {
      throw error
    }
    if (error?.statusCode === 403) return
    throw error
  }
}

const resolveRosterPerson = async (context, body = {}, { allowAll = false } = {}) => {
  const roster = await getRosterPeople(context)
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
    (requestedCode && normalizeLower(person.employeeCode) === normalizeLower(requestedCode)) ||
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

const leaveKey = (record = {}) => `${normalizeText(record.sourceCollection)}:${normalizeText(record.sourceId)}:${dateOnlyKey(record.startDate || record.fromDate || record.date)}`

const countLeaveDays = (record = {}) => {
  if (Number.isFinite(Number(record.totalDays)) && Number(record.totalDays) > 0) {
    return Number(record.totalDays)
  }
  return computeInclusiveDays(record.startDate || record.fromDate || record.date, record.endDate || record.toDate || record.startDate || record.fromDate || record.date)
}

const normalizeLeaveRecord = (doc = {}) => {
  const startDate = doc.startDate || doc.fromDate || doc.date || null
  const endDate = doc.endDate || doc.toDate || startDate || null
  const totalDays = countLeaveDays({
    totalDays: doc.totalDays,
    startDate,
    endDate
  })
  return {
    companyId: doc.companyId ? String(doc.companyId) : '',
    sourceCollection: normalizeText(doc.sourceCollection),
    sourceId: normalizeText(doc.sourceId),
    personId: normalizeText(doc.personId || doc.sourceId),
    personRole: normalizeLower(doc.personRole || doc.role),
    employeeId: normalizeText(doc.employeeId || doc.employeeCode || doc.personId || doc.sourceId),
    employeeCode: normalizeText(doc.employeeCode || doc.employeeId || doc.personId || doc.sourceId),
    employeeName: normalizeText(doc.employeeName || doc.name),
    employeeEmail: normalizeLower(doc.employeeEmail || doc.email),
    departmentId: normalizeText(doc.departmentId),
    department: normalizeText(doc.department || doc.departmentName),
    departmentName: normalizeText(doc.departmentName || doc.department),
    leaveType: normalizeLeaveType(doc.leaveType || doc.type),
    startDate,
    endDate,
    fromDate: doc.fromDate || startDate || null,
    toDate: doc.toDate || endDate || startDate || null,
    totalDays,
    reason: normalizeText(doc.reason),
    status: normalizeStatus(doc.status || 'pending'),
    rejectionReason: normalizeText(doc.rejectionReason),
    reviewedBy: normalizeText(doc.reviewedBy || ''),
    reviewedByName: normalizeText(doc.reviewedByName || ''),
    reviewedAt: doc.reviewedAt || null,
    createdAt: doc.createdAt || null,
    updatedAt: doc.updatedAt || null,
    source: normalizeText(doc.source || 'manual')
  }
}

const getPolicyDocument = async (tenantDb, companyId, { create = true } = {}) => {
  const collection = await getLeavePolicyCollection(tenantDb)
  const companyObjectId = toObjectId(companyId)
  if (!companyObjectId) {
    throw createError('Invalid company id', 400)
  }

  let policy = await collection.findOne({ companyId: companyObjectId })
  if (!policy && create) {
    const now = new Date()
    const result = await collection.insertOne({
      companyId: companyObjectId,
      ...DEFAULT_LEAVE_POLICY,
      createdAt: now,
      updatedAt: now
    })
    policy = await collection.findOne({ _id: result.insertedId })
  }

  return policy
}

const toPolicyPayload = (policy, companyId = '') => {
  const normalized = normalizePolicy({
    casual: policy?.casual,
    sick: policy?.sick,
    earned: policy?.earned
  })
  return {
    id: policy?._id ? String(policy._id) : '',
    _id: policy?._id ? String(policy._id) : '',
    companyId: String(policy?.companyId || companyId || ''),
    ...normalized,
    createdAt: policy?.createdAt || null,
    updatedAt: policy?.updatedAt || null
  }
}

const computeBalance = (leaves = [], policy = DEFAULT_LEAVE_POLICY) => {
  const used = { casual: 0, sick: 0, earned: 0 }
  for (const record of leaves) {
    if (normalizeStatus(record.status) !== 'approved') continue
    const type = normalizeLeaveType(record.leaveType)
    const days = countLeaveDays(record)
    if (type === 'casual' || type === 'sick' || type === 'earned') {
      used[type] += days
    }
  }

  const balance = {
    casual: Math.max(0, Number(policy.casual || 0) - used.casual),
    sick: Math.max(0, Number(policy.sick || 0) - used.sick),
    earned: Math.max(0, Number(policy.earned || 0) - used.earned)
  }

  return { balance, used }
}

const findLeaveByEmployee = (query = {}, person = {}) => {
  const criteria = []
  const employeeId = normalizeText(query.employeeId || query.personId || '')
  const email = normalizeLower(query.email || '')
  if (employeeId) {
    criteria.push(
      { employeeId },
      { employeeCode: employeeId },
      { personId: employeeId },
      { sourceId: employeeId }
    )
  }
  if (email) {
    criteria.push({ employeeEmail: email }, { email })
  }
  if (person.employeeId) {
    criteria.push({ employeeId: person.employeeId }, { employeeCode: person.employeeId })
  }
  if (person.id) {
    criteria.push({ personId: person.id }, { sourceId: person.id })
  }
  if (person.email) {
    criteria.push({ employeeEmail: person.email }, { email: person.email })
  }
  return criteria
}

const leaveRangeQuery = (dateValue) => {
  const date = startOfUtcDay(dateValue)
  if (!date) return {}
  return {
    $and: [
      { $or: [{ startDate: { $lte: date } }, { fromDate: { $lte: date } }] },
      { $or: [{ endDate: { $gte: date } }, { toDate: { $gte: date } }, { endDate: null }, { toDate: null }] }
    ]
  }
}

const buildLeavePayload = async (context, body = {}, existing = null) => {
  const person = await resolveRosterPerson(context, body, { allowAll: false })
  const startDate = toDateOrNull(body.startDate ?? body.fromDate ?? existing?.startDate ?? existing?.fromDate)
  const endDate = toDateOrNull(body.endDate ?? body.toDate ?? existing?.endDate ?? existing?.toDate ?? startDate)
  if (!startDate) throw createError('Start date is required', 400)
  if (!endDate) throw createError('End date is required', 400)
  if (endDate < startDate) throw createError('End date cannot be before start date', 400)

  const leaveType = normalizeLeaveType(body.leaveType ?? existing?.leaveType)
  const totalDays = computeInclusiveDays(startDate, endDate)
  if (totalDays <= 0) throw createError('Leave duration is invalid', 400)

  const payload = {
    companyId: context.company?._id,
    sourceCollection: person.sourceCollection,
    sourceId: person.sourceId || person.id,
    personId: person.id,
    personRole: person.role,
    employeeId: person.employeeId || person.employeeCode || person.id,
    employeeCode: person.employeeCode || person.employeeId || person.id,
    employeeName: person.name,
    employeeEmail: person.email,
    departmentId: person.departmentId || '',
    department: person.department || '',
    departmentName: person.department || '',
    leaveType,
    startDate,
    endDate,
    fromDate: startDate,
    toDate: endDate,
    totalDays,
    reason: normalizeText(body.reason ?? existing?.reason),
    status: normalizeStatus(body.status ?? existing?.status ?? 'pending'),
    rejectionReason: normalizeText(body.rejectionReason ?? existing?.rejectionReason),
    reviewedBy: normalizeText(body.reviewedBy ?? existing?.reviewedBy),
    reviewedByName: normalizeText(body.reviewedByName ?? existing?.reviewedByName),
    reviewedAt: body.reviewedAt ?? existing?.reviewedAt ?? null,
    source: normalizeText(body.source ?? existing?.source ?? 'manual')
  }

  if (!payload.employeeId) throw createError('Employee is required', 400)
  if (!payload.leaveType) throw createError('Leave type is required', 400)
  return payload
}

const findDuplicateLeave = async (collection, payload, excludeId = null) => {
  const query = {
    companyId: toObjectId(payload.companyId),
    sourceCollection: payload.sourceCollection,
    sourceId: payload.sourceId,
    startDate: payload.startDate,
    endDate: payload.endDate,
    leaveType: payload.leaveType
  }
  if (excludeId) query._id = { $ne: excludeId }
  return collection.findOne(query)
}

export const listLeaves = async (context, query = {}) => {
  const { tenantDb, company } = context
  await assertLeaveManagementEnabled(company?._id)
  const collection = await getLeaveCollection(tenantDb)
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(500, Math.max(1, Number(query.limit) || 50))
  const status = normalizeLower(query.status || 'all')
  const employeeId = normalizeText(query.employeeId || '')
  const departmentId = normalizeText(query.departmentId || query.department || '')
  const leaveType = normalizeLower(query.leaveType || query.type || 'all')

  const mongoQuery = {
    companyId: toObjectId(company?._id)
  }

  if (status && status !== 'all') mongoQuery.status = status
  if (leaveType && leaveType !== 'all') mongoQuery.leaveType = normalizeLeaveType(leaveType)
  if (employeeId && employeeId !== 'all') {
    mongoQuery.$or = [
      { employeeId },
      { employeeCode: employeeId },
      { personId: employeeId },
      { sourceId: employeeId }
    ]
  }
  if (departmentId && departmentId !== 'all') {
    mongoQuery.departmentId = departmentId
  }

  if (query.date) {
    Object.assign(mongoQuery, leaveRangeQuery(query.date))
  }

  if (query.mine === 'true' || query.scope === 'mine' || !isReviewerActor(context)) {
    const person = await getCurrentRosterPerson(context)
    if (!person) throw createError('Current user leave profile not found', 404)
    const ownQuery = getOwnLeaveIdentityQuery(person)
    mongoQuery.$and = [...(mongoQuery.$and || []), ownQuery]
  }

  const [items, total] = await Promise.all([
    collection.find(mongoQuery).sort({ createdAt: -1, startDate: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    collection.countDocuments(mongoQuery)
  ])

  const rows = items.map(toPlainLeave)
  return {
    items: rows,
    data: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  }
}

export const getLeaveById = async (context, id) => {
  const { tenantDb, company } = context
  await assertLeaveManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) throw createError('Invalid leave id', 400)

  const collection = await getLeaveCollection(tenantDb)
  const record = await collection.findOne({ _id: lookupId, companyId: toObjectId(company?._id) })
  if (!record) throw createError('Leave request not found', 404)
  await assertCanReadLeave(context, record)

  const item = toPlainLeave(record)
  return { item, data: item }
}

export const createLeave = async (context, body = {}) => {
  const { tenantDb, company } = context
  await assertLeaveManagementEnabled(company?._id)
  const collection = await getLeaveCollection(tenantDb)
  const payload = await buildLeavePayload(context, body)
  if (!isReviewerActor(context)) {
    await assertCanReadLeave(context, payload)
  }
  if (isReviewerActor(context) && normalizeStatus(payload.status) === 'approved' && await isOwnLeaveRecord(context, payload)) {
    throw createError('You cannot assign approved leave to yourself. Apply from My Leave for company admin approval.', 403)
  }
  const now = new Date()
  if (['approved', 'rejected'].includes(normalizeStatus(payload.status)) && isReviewerActor(context)) {
    payload.reviewedBy = normalizeText(context.authUser?.id || context.authUser?.email || '')
    payload.reviewedByName = normalizeText(context.authUser?.name || context.authUser?.fullName || '')
    payload.reviewedAt = now
  }
  const duplicate = await findDuplicateLeave(collection, payload)
  if (duplicate) {
    throw createError('Leave request already exists for this period', 409)
  }

  const result = await collection.insertOne({
    ...normalizeLeaveRecord(payload),
    companyId: toObjectId(company?._id),
    createdAt: now,
    updatedAt: now
  })

  const record = await collection.findOne({ _id: result.insertedId })
  return {
    item: toPlainLeave(record),
    data: toPlainLeave(record),
    message: 'Leave request created successfully'
  }
}

export const updateLeave = async (context, id, body = {}) => {
  const { tenantDb, company } = context
  await assertLeaveManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) throw createError('Invalid leave id', 400)

  const collection = await getLeaveCollection(tenantDb)
  const existing = await collection.findOne({ _id: lookupId, companyId: toObjectId(company?._id) })
  if (!existing) throw createError('Leave request not found', 404)
  await assertCanReadLeave(context, existing)
  if (normalizeStatus(existing.status) !== 'pending') throw createError('Only pending leave requests can be edited', 400)

  const payload = await buildLeavePayload(context, body, existing)
  if (!isReviewerActor(context)) {
    await assertCanReadLeave(context, payload)
  }
  const duplicate = await findDuplicateLeave(collection, payload, lookupId)
  if (duplicate) {
    throw createError('Leave request already exists for this period', 409)
  }

  const now = new Date()
  await collection.updateOne(
    { _id: lookupId },
    {
      $set: {
        ...normalizeLeaveRecord({ ...existing, ...payload }),
        companyId: toObjectId(company?._id),
        updatedAt: now
      }
    }
  )

  const record = await collection.findOne({ _id: lookupId })
  return {
    item: toPlainLeave(record),
    data: toPlainLeave(record),
    message: 'Leave request updated successfully'
  }
}

export const cancelLeave = async (context, id) => {
  const { tenantDb, company } = context
  await assertLeaveManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) throw createError('Invalid leave id', 400)

  const collection = await getLeaveCollection(tenantDb)
  const existing = await collection.findOne({ _id: lookupId, companyId: toObjectId(company?._id) })
  if (!existing) throw createError('Leave request not found', 404)
  await assertCanReadLeave(context, existing)
  if (normalizeStatus(existing.status) !== 'pending') throw createError('Only pending leave requests can be cancelled', 400)

  const now = new Date()
  await collection.updateOne(
    { _id: lookupId },
    { $set: { status: 'cancelled', updatedAt: now } }
  )

  const record = await collection.findOne({ _id: lookupId })
  return {
    item: toPlainLeave(record),
    data: toPlainLeave(record),
    message: 'Leave request cancelled successfully'
  }
}

export const approveLeave = async (context, id) => {
  const { tenantDb, company, authUser } = context
  await assertLeaveManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) throw createError('Invalid leave id', 400)

  const collection = await getLeaveCollection(tenantDb)
  const existing = await collection.findOne({ _id: lookupId, companyId: toObjectId(company?._id) })
  if (!existing) throw createError('Leave request not found', 404)
  await assertCanReviewLeaveRecord(context, existing)
  if (normalizeStatus(existing.status) !== 'pending') throw createError('Only pending leave requests can be approved', 400)

  const now = new Date()
  await collection.updateOne(
    { _id: lookupId },
    {
      $set: {
        status: 'approved',
        reviewedBy: normalizeText(authUser?.id || authUser?.email || ''),
        reviewedByName: normalizeText(authUser?.name || authUser?.fullName || ''),
        reviewedAt: now,
        updatedAt: now
      }
    }
  )

  const record = await collection.findOne({ _id: lookupId })
  return {
    item: toPlainLeave(record),
    data: toPlainLeave(record),
    message: 'Leave approved successfully'
  }
}

export const rejectLeave = async (context, id, rejectionReason = '') => {
  const { tenantDb, company, authUser } = context
  await assertLeaveManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) throw createError('Invalid leave id', 400)

  const reason = normalizeText(rejectionReason)
  if (!reason) throw createError('Rejection reason is required', 400)

  const collection = await getLeaveCollection(tenantDb)
  const existing = await collection.findOne({ _id: lookupId, companyId: toObjectId(company?._id) })
  if (!existing) throw createError('Leave request not found', 404)
  await assertCanReviewLeaveRecord(context, existing)
  if (normalizeStatus(existing.status) !== 'pending') throw createError('Only pending leave requests can be rejected', 400)

  const now = new Date()
  await collection.updateOne(
    { _id: lookupId },
    {
      $set: {
        status: 'rejected',
        rejectionReason: reason,
        reviewedBy: normalizeText(authUser?.id || authUser?.email || ''),
        reviewedByName: normalizeText(authUser?.name || authUser?.fullName || ''),
        reviewedAt: now,
        updatedAt: now
      }
    }
  )

  const record = await collection.findOne({ _id: lookupId })
  return {
    item: toPlainLeave(record),
    data: toPlainLeave(record),
    message: 'Leave rejected successfully'
  }
}

export const getLeaveBalance = async (context, employeeId) => {
  const { tenantDb, company } = context
  await assertLeaveManagementEnabled(company?._id)
  const person = employeeId
    ? await resolveRosterPerson(context, { employeeId }, { allowAll: false })
    : await getCurrentRosterPerson(context)
  if (!person) throw createError('Current user leave profile not found', 404)
  if (!isReviewerActor(context)) {
    await assertCanReadLeave(context, {
      personId: person.id,
      sourceId: person.sourceId,
      employeeId: person.employeeId,
      employeeCode: person.employeeCode,
      employeeEmail: person.email
    })
  }
  const collection = await getLeaveCollection(tenantDb)
  const companyId = toObjectId(company?._id)
  const leaves = await collection.find({
    companyId,
    $or: [
      { employeeId: person.employeeId },
      { employeeCode: person.employeeCode },
      { personId: person.id },
      { sourceId: person.id },
      { employeeEmail: person.email },
      { email: person.email }
    ]
  }).toArray()

  const policyDoc = await getPolicyDocument(tenantDb, company?._id, { create: true })
  const policy = toPolicyPayload(policyDoc, company?._id)
  const { balance, used } = computeBalance(leaves.map(normalizeLeaveRecord), policy)

  return {
    item: {
      employee: person,
      policy,
      balance,
      used,
      totalApprovedDays: used.casual + used.sick + used.earned,
      leaves: leaves.map((record) => toPlainLeave(record))
    },
    data: {
      employee: person,
      policy,
      balance,
      used,
      totalApprovedDays: used.casual + used.sick + used.earned,
      leaves: leaves.map((record) => toPlainLeave(record))
    }
  }
}

export const getLeavePolicy = async ({ tenantDb, company }) => {
  await assertLeaveManagementEnabled(company?._id)
  const policyDoc = await getPolicyDocument(tenantDb, company?._id, { create: true })
  const policy = toPolicyPayload(policyDoc, company?._id)
  return {
    item: policy,
    data: policy
  }
}

export const setLeavePolicy = async (context, body = {}) => {
  const { tenantDb, company } = context
  assertCanWritePolicy(context)
  await assertLeaveManagementEnabled(company?._id)
  const collection = await getLeavePolicyCollection(tenantDb)
  const companyId = toObjectId(company?._id)
  const nextPolicy = normalizePolicy(body)
  const now = new Date()

  const existing = await collection.findOne({ companyId })
  if (existing) {
    await collection.updateOne(
      { _id: existing._id },
      { $set: { ...nextPolicy, updatedAt: now } }
    )
  } else {
    await collection.insertOne({
      companyId,
      ...nextPolicy,
      createdAt: now,
      updatedAt: now
    })
  }

  const policyDoc = await collection.findOne({ companyId })
  const policy = toPolicyPayload(policyDoc, company?._id)
  return {
    item: policy,
    data: policy,
    message: 'Leave policy saved successfully'
  }
}
