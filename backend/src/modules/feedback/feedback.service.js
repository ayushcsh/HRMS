import mongoose from 'mongoose'

const FEEDBACK_COLLECTION = 'feedback'
const VALID_STATUSES = new Set(['Pending', 'Reviewed', 'Implemented', 'Closed'])
const VALID_CATEGORIES = new Set(['Work Culture', 'Management', 'Training', 'Facilities', 'Policy', 'Other'])
const VALID_TYPES = new Set(['Suggestion', 'Concern', 'Appreciation', 'Improvement'])
const ensuredTenantIndexes = new Set()

const createError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode })
const normalizeText = (value = '') => String(value || '').trim()
const normalizeLower = (value = '') => normalizeText(value).toLowerCase()

const toObjectId = (value) => {
  const text = normalizeText(value)
  return mongoose.Types.ObjectId.isValid(text) ? new mongoose.Types.ObjectId(text) : null
}

const todayKey = () => new Date().toISOString().slice(0, 10)

const normalizeStatus = (value = 'Pending') => {
  const found = [...VALID_STATUSES].find((status) => normalizeLower(status) === normalizeLower(value))
  return found || 'Pending'
}

const normalizeCategory = (value = 'Work Culture') => {
  const found = [...VALID_CATEGORIES].find((category) => normalizeLower(category) === normalizeLower(value))
  return found || 'Other'
}

const normalizeType = (value = 'Suggestion') => {
  const found = [...VALID_TYPES].find((type) => normalizeLower(type) === normalizeLower(value))
  return found || 'Suggestion'
}

const ensureIndexes = async (tenantDb) => {
  const key = `${tenantDb.databaseName}.${FEEDBACK_COLLECTION}`
  if (ensuredTenantIndexes.has(key)) return

  const collection = tenantDb.collection(FEEDBACK_COLLECTION)
  await Promise.all([
    collection.createIndex({ companyId: 1, createdAt: -1 }),
    collection.createIndex({ companyId: 1, submitterRole: 1, submitterId: 1, createdAt: -1 }),
    collection.createIndex({ companyId: 1, status: 1, createdAt: -1 }),
    collection.createIndex({ feedbackNo: 1 }, { unique: true, sparse: true })
  ])
  ensuredTenantIndexes.add(key)
}

const getFeedbackCollection = async (tenantDb) => {
  await ensureIndexes(tenantDb)
  return tenantDb.collection(FEEDBACK_COLLECTION)
}

const roleOf = (context = {}) => normalizeLower(context.authUser?.role)
const canManageAll = (context = {}) => ['admin', 'hr'].includes(roleOf(context))
const canViewAll = (context = {}) => ['admin', 'hr', 'manager'].includes(roleOf(context))
const canDeleteFeedback = (context = {}) => roleOf(context) === 'admin'

const buildFeedbackNo = async (collection) => {
  const datePart = todayKey().replace(/-/g, '')
  const count = await collection.countDocuments({ feedbackNo: { $regex: `^FDB-${datePart}-` } })
  return `FDB-${datePart}-${String(count + 1).padStart(3, '0')}`
}

const actorIdentity = (context = {}) => {
  const user = context.authUser || {}
  const role = normalizeLower(user.role || 'employee')
  return {
    submitterId: normalizeText(user._id || user.id),
    submitterName: normalizeText(user.name || user.fullName || user.email || role),
    submitterEmail: normalizeLower(user.email || user.loginEmail),
    submitterRole: role,
    employeeId: normalizeText(user.employeeId || user.employeeCode || user._id || user.id),
    employeeName: normalizeText(user.name || user.fullName || user.email || role),
    department: normalizeText(user.department || user.departmentName || '')
  }
}

const toPlainFeedback = (doc = {}) => ({
  ...doc,
  id: String(doc._id || doc.id || ''),
  _id: String(doc._id || doc.id || ''),
  companyId: String(doc.companyId || ''),
  dateSubmitted: doc.dateSubmitted || (doc.createdAt ? new Date(doc.createdAt).toISOString().slice(0, 10) : ''),
  status: normalizeStatus(doc.status),
  feedbackCategory: normalizeCategory(doc.feedbackCategory),
  feedbackType: normalizeType(doc.feedbackType)
})

const visibilityQuery = (context = {}) => {
  const companyId = toObjectId(context.company?._id)
  const query = { companyId }
  if (canViewAll(context)) return query

  const actor = actorIdentity(context)
  query.$or = [
    { submitterId: actor.submitterId },
    { submitterEmail: actor.submitterEmail },
    { employeeId: actor.employeeId }
  ].filter((item) => Object.values(item)[0])
  return query
}

const applyFilters = (query = {}, params = {}) => {
  const status = normalizeText(params.status)
  const category = normalizeText(params.category || params.feedbackCategory)
  const submitterRole = normalizeLower(params.submitterRole || params.role)
  const search = normalizeText(params.search || params.q)
  const dateFrom = normalizeText(params.dateFrom)
  const dateTo = normalizeText(params.dateTo)

  if (status && normalizeLower(status) !== 'all') query.status = normalizeStatus(status)
  if (category && normalizeLower(category) !== 'all') query.feedbackCategory = normalizeCategory(category)
  if (submitterRole && submitterRole !== 'all') query.submitterRole = submitterRole
  if (dateFrom || dateTo) {
    query.dateSubmitted = {
      ...(dateFrom ? { $gte: dateFrom } : {}),
      ...(dateTo ? { $lte: dateTo } : {})
    }
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    query.$and = [
      ...(query.$and || []),
      {
        $or: [
          { feedbackNo: regex },
          { employeeName: regex },
          { submitterName: regex },
          { feedbackCategory: regex },
          { feedbackType: regex },
          { feedbackDetails: regex },
          { status: regex }
        ]
      }
    ]
  }
  return query
}

export const listFeedback = async (context = {}, params = {}) => {
  const collection = await getFeedbackCollection(context.tenantDb)
  const page = Math.max(1, Number(params.page) || 1)
  const limit = Math.min(500, Math.max(1, Number(params.limit) || 100))
  const query = applyFilters(visibilityQuery(context), params)

  const [items, total] = await Promise.all([
    collection.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    collection.countDocuments(query)
  ])

  return {
    items: items.map(toPlainFeedback),
    data: items.map(toPlainFeedback),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  }
}

export const createFeedback = async (context = {}, body = {}) => {
  const collection = await getFeedbackCollection(context.tenantDb)
  const actor = actorIdentity(context)
  const feedbackDetails = normalizeText(body.feedbackDetails)
  if (!feedbackDetails) throw createError('Feedback details are required', 400)

  const now = new Date()
  const result = await collection.insertOne({
    companyId: toObjectId(context.company?._id),
    feedbackNo: normalizeText(body.feedbackNo) || await buildFeedbackNo(collection),
    submitterId: actor.submitterId,
    submitterName: actor.submitterName,
    submitterEmail: actor.submitterEmail,
    submitterRole: actor.submitterRole,
    employeeId: normalizeText(body.employeeId) || actor.employeeId,
    employeeName: normalizeText(body.employeeName) || actor.employeeName,
    department: normalizeText(body.department) || actor.department || 'General',
    dateSubmitted: todayKey(),
    feedbackCategory: normalizeCategory(body.feedbackCategory),
    feedbackType: normalizeType(body.feedbackType),
    feedbackDetails,
    actionTaken: normalizeText(body.actionTaken),
    status: 'Pending',
    createdAt: now,
    updatedAt: now
  })

  const item = await collection.findOne({ _id: result.insertedId })
  return { item: toPlainFeedback(item), data: toPlainFeedback(item), message: 'Feedback submitted successfully' }
}

const getEditableFeedback = async (context = {}, id) => {
  const feedbackId = toObjectId(id)
  if (!feedbackId) throw createError('Invalid feedback id', 400)

  const collection = await getFeedbackCollection(context.tenantDb)
  const item = await collection.findOne({ _id: feedbackId, companyId: toObjectId(context.company?._id) })
  if (!item) throw createError('Feedback not found', 404)
  return { collection, item }
}

const assertCanMutate = (context = {}, item = {}) => {
  if (canManageAll(context)) return
  const actor = actorIdentity(context)
  const owns = [item.submitterId, item.submitterEmail, item.employeeId].some((value) =>
    [actor.submitterId, actor.submitterEmail, actor.employeeId].includes(normalizeText(value))
  )
  if (!owns) throw createError('You can only update your own feedback', 403)
  if (normalizeStatus(item.status) !== 'Pending') throw createError('Only pending feedback can be changed', 400)
}

export const updateFeedback = async (context = {}, id, body = {}) => {
  const { collection, item } = await getEditableFeedback(context, id)
  assertCanMutate(context, item)

  const patch = {
    feedbackCategory: normalizeCategory(body.feedbackCategory ?? item.feedbackCategory),
    feedbackType: normalizeType(body.feedbackType ?? item.feedbackType),
    feedbackDetails: normalizeText(body.feedbackDetails ?? item.feedbackDetails),
    updatedAt: new Date()
  }

  if (!patch.feedbackDetails) throw createError('Feedback details are required', 400)

  if (canManageAll(context)) {
    patch.status = normalizeStatus(body.status ?? item.status)
    patch.actionTaken = normalizeText(body.actionTaken ?? item.actionTaken)
  }

  await collection.updateOne({ _id: item._id }, { $set: patch })
  const fresh = await collection.findOne({ _id: item._id })
  return { item: toPlainFeedback(fresh), data: toPlainFeedback(fresh), message: 'Feedback updated successfully' }
}

export const updateFeedbackStatus = async (context = {}, id, body = {}) => {
  if (!canManageAll(context)) throw createError('Only admin or HR can update feedback status', 403)

  const { collection, item } = await getEditableFeedback(context, id)
  const status = normalizeStatus(body.status)
  const actionTaken = normalizeText(body.actionTaken) || (
    status === 'Reviewed' ? 'Reviewed' :
    status === 'Implemented' ? 'Action implemented' :
    status === 'Closed' ? 'Feedback closed' :
    item.actionTaken || ''
  )

  await collection.updateOne(
    { _id: item._id },
    { $set: { status, actionTaken, updatedAt: new Date() } }
  )
  const fresh = await collection.findOne({ _id: item._id })
  return { item: toPlainFeedback(fresh), data: toPlainFeedback(fresh), message: `Feedback marked as ${status}` }
}

export const deleteFeedback = async (context = {}, id) => {
  if (!canDeleteFeedback(context)) throw createError('Only company admin can delete feedback', 403)
  const { collection, item } = await getEditableFeedback(context, id)
  await collection.deleteOne({ _id: item._id })
  return { item: toPlainFeedback(item), data: toPlainFeedback(item), message: 'Feedback deleted successfully' }
}
