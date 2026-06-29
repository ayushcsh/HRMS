import mongoose from 'mongoose'
import { User } from '../../models/user.model.js'

const PERFORMANCE_COLLECTION = 'performance_reviews'
const VALID_STATUSES = new Set(['draft', 'in-progress', 'submitted', 'finalized'])
const VALID_ARCHIVE_VALUES = new Set(['true', 'false', 'all'])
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

const escapeRegex = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const toObjectId = (value) => {
  const text = normalizeText(value)
  return mongoose.Types.ObjectId.isValid(text) ? new mongoose.Types.ObjectId(text) : null
}

const normalizeStatus = (value = 'draft') => {
  const status = normalizeLower(value || 'draft')
  return VALID_STATUSES.has(status) ? status : 'draft'
}

const normalizeArchiveFilter = (value = 'false') => {
  const status = normalizeLower(value || 'false')
  return VALID_ARCHIVE_VALUES.has(status) ? status : 'false'
}

const normalizeBoolean = (value = false) => {
  if (typeof value === 'boolean') return value
  const text = normalizeLower(value)
  return ['true', '1', 'yes', 'on'].includes(text)
}

const toDateOrNull = (value) => {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const toDateInput = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

const toPlainReview = (doc) => {
  if (!doc) return null
  const item = typeof doc.toObject === 'function' ? doc.toObject() : doc
  return {
    ...item,
    id: String(item._id),
    _id: String(item._id)
  }
}

const normalizeRosterPerson = (person = {}, role = '', sourceCollection = '') => ({
  id: normalizeText(person._id || person.id || person.userId),
  _id: normalizeText(person._id || person.id || person.userId),
  userId: normalizeText(person.userId || person._id || person.id),
  sourceId: normalizeText(person.sourceId || person._id || person.id || person.userId),
  sourceCollection,
  name: normalizeText(person.name || person.fullName || person.employeeName || '-') || '-',
  email: normalizeLower(person.email || person.loginEmail || ''),
  role: normalizeLower(person.role || role),
  employeeId: normalizeText(person.employeeId || person.employeeCode || person.employeeId || person.userId || person._id || person.id),
  employeeCode: normalizeText(person.employeeCode || person.employeeId || person.userId || person._id || person.id),
  status: normalizeLower(person.status || 'active')
})

const mergePeople = (items = []) => {
  const merged = new Map()
  for (const person of items) {
    const key = normalizeLower(person.email || person.userId || person.sourceId || person.employeeCode || person.employeeId || person.name)
    if (!key) continue
    merged.set(key, { ...(merged.get(key) || {}), ...person })
  }
  return [...merged.values()]
}

const fetchTenantDocs = async (tenantDb, collectionNames = [], { query = {}, projection = {}, sort = { createdAt: -1 }, limit = 1000 } = {}) => {
  const lists = await Promise.all(collectionNames.map(async (name) => {
    try {
      return await tenantDb.collection(name).find(query, { projection }).sort(sort).limit(limit).toArray()
    } catch (_error) {
      return []
    }
  }))
  return lists.flat()
}

const ensureIndexes = async (tenantDb) => {
  const key = `${tenantDb.databaseName}.${PERFORMANCE_COLLECTION}`
  if (ensuredTenantIndexes.has(key)) return

  const collection = tenantDb.collection(PERFORMANCE_COLLECTION)
  await Promise.all([
    collection.createIndex({ companyId: 1, archived: 1, status: 1, reviewDate: -1 }),
    collection.createIndex({ companyId: 1, employeeId: 1, reviewDate: -1 }),
    collection.createIndex({ companyId: 1, reviewerId: 1, reviewDate: -1 }),
    collection.createIndex({ companyId: 1, cycle: 1, reviewDate: -1 }),
    collection.createIndex({ companyId: 1, createdAt: -1 })
  ])
  ensuredTenantIndexes.add(key)
}

const getPerformanceCollection = async (tenantDb) => {
  await ensureIndexes(tenantDb)
  return tenantDb.collection(PERFORMANCE_COLLECTION)
}

const getCompanyPeople = async ({ tenantDb, company }) => {
  const companyUsers = await User.find({
    $or: [
      { companyId: company?._id },
      { companyIds: company?._id }
    ]
  }).sort({ createdAt: -1 }).lean()

  const tenantPeopleGroups = await Promise.all(
    ROSTER_COLLECTIONS.map(async ({ collection, role }) => {
      const rows = await fetchTenantDocs(tenantDb, [collection], {
        projection: {
          name: 1,
          fullName: 1,
          employeeName: 1,
          email: 1,
          loginEmail: 1,
          employeeId: 1,
          employeeCode: 1,
          status: 1,
          userId: 1,
          sourceId: 1
        }
      })
      return rows.map((row) => normalizeRosterPerson(row, role, collection))
    })
  )

  const globalPeople = companyUsers
    .filter((user) => ['admin', 'hr', 'manager', 'employee'].includes(normalizeLower(user.role)))
    .map((user) => normalizeRosterPerson(user, user.role, 'users'))

  return mergePeople([...globalPeople, ...tenantPeopleGroups.flat()])
}

const buildReviewPayload = (body = {}, existing = {}) => {
  const cycle = normalizeText(body.cycle ?? existing.cycle)
  const employeeId = normalizeText(body.employeeId ?? existing.employeeId)
  const reviewerId = normalizeText(body.reviewerId ?? existing.reviewerId)
  const goal = normalizeText(body.goal ?? existing.goal)
  const feedback = normalizeText(body.feedback ?? existing.feedback)
  const reviewDate = toDateOrNull(body.reviewDate ?? existing.reviewDate)
  const selfScore = Number.isFinite(Number(body.selfScore)) ? Number(body.selfScore) : Number(existing.selfScore ?? 0)
  const managerScore = Number.isFinite(Number(body.managerScore)) ? Number(body.managerScore) : Number(existing.managerScore ?? 0)

  const normalizedSelfScore = Number.isFinite(selfScore) ? Math.max(0, Math.min(5, selfScore)) : 0
  const normalizedManagerScore = Number.isFinite(managerScore) ? Math.max(0, Math.min(5, managerScore)) : 0
  const finalScore = Number(((normalizedSelfScore + normalizedManagerScore) / 2).toFixed(1))
  const status = normalizeStatus(body.status ?? existing.status ?? 'draft')

  return {
    cycle,
    employeeId,
    reviewerId,
    goal,
    selfScore: normalizedSelfScore,
    managerScore: normalizedManagerScore,
    finalScore,
    rating: finalScore,
    feedback,
    status,
    archived: normalizeBoolean(body.archived ?? existing.archived ?? false),
    reviewDate
  }
}

const toReviewUser = (person = {}) => ({
  id: person.id || person.userId || person.sourceId || '',
  name: person.name || 'Employee',
  email: person.email || '',
  role: person.role || ''
})

const enrichReview = (review = {}, users = []) => {
  const employee = users.find((person) => [person.id, person.userId, person.sourceId, person.employeeId, person.employeeCode, person.email].includes(review.employeeId))
  const reviewer = users.find((person) => [person.id, person.userId, person.sourceId, person.employeeId, person.employeeCode, person.email].includes(review.reviewerId))

  return {
    ...review,
    employeeName: review.employeeName || employee?.name || '',
    employeeEmail: review.employeeEmail || employee?.email || '',
    reviewerName: review.reviewerName || reviewer?.name || '',
    reviewerEmail: review.reviewerEmail || reviewer?.email || '',
    reviewDate: toDateInput(review.reviewDate)
  }
}

export const listPerformanceReviews = async ({ tenantDb, company }, query = {}) => {
  const collection = await getPerformanceCollection(tenantDb)
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(500, Math.max(1, Number(query.limit) || 50))
  const search = normalizeText(query.search)
  const cycle = normalizeText(query.cycle)
  const status = normalizeLower(query.status || 'all')
  const employeeId = normalizeText(query.employeeId || 'all')
  const archiveFilter = normalizeArchiveFilter(query.archived ?? 'false')
  const companyId = toObjectId(company?._id)

  const mongoQuery = {
    companyId
  }

  if (cycle && cycle !== 'all') mongoQuery.cycle = cycle
  if (status && status !== 'all') mongoQuery.status = status
  if (employeeId && employeeId !== 'all') mongoQuery.employeeId = employeeId
  if (archiveFilter === 'true') mongoQuery.archived = true
  if (archiveFilter === 'false') mongoQuery.archived = { $ne: true }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i')
    mongoQuery.$or = [
      { cycle: regex },
      { goal: regex },
      { feedback: regex },
      { employeeName: regex },
      { reviewerName: regex },
      { status: regex }
    ]
  }

  const [items, total, users] = await Promise.all([
    collection.find(mongoQuery).sort({ reviewDate: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    collection.countDocuments(mongoQuery),
    getCompanyPeople({ tenantDb, company })
  ])

  const normalizedUsers = users.map(toReviewUser)
  const rows = items.map((item) => enrichReview(toPlainReview(item), users))

  return {
    items: rows,
    data: rows,
    users: normalizedUsers.filter((user) => user.id),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  }
}

export const createPerformanceReview = async ({ tenantDb, company }, body = {}) => {
  const collection = await getPerformanceCollection(tenantDb)
  const users = await getCompanyPeople({ tenantDb, company })
  const payload = buildReviewPayload(body)
  if (!payload.cycle) throw createError('Review cycle is required', 400)
  if (!payload.employeeId) throw createError('Employee is required', 400)
  if (!payload.goal) throw createError('Goal is required', 400)

  const employee = users.find((person) => [person.id, person.userId, person.sourceId, person.employeeId, person.employeeCode, person.email].includes(payload.employeeId))
  const reviewer = users.find((person) => [person.id, person.userId, person.sourceId, person.employeeId, person.employeeCode, person.email].includes(payload.reviewerId))

  const now = new Date()
  const result = await collection.insertOne({
    companyId: toObjectId(company?._id),
    ...payload,
    employeeName: employee?.name || body.employeeName || '',
    employeeEmail: employee?.email || body.employeeEmail || '',
    reviewerName: reviewer?.name || body.reviewerName || '',
    reviewerEmail: reviewer?.email || body.reviewerEmail || '',
    createdAt: now,
    updatedAt: now
  })

  const record = await collection.findOne({ _id: result.insertedId })
  const item = enrichReview(toPlainReview(record), users)
  return {
    item,
    data: item,
    message: 'Performance review created successfully'
  }
}

export const updatePerformanceReview = async ({ tenantDb, company }, id, body = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid performance review id', 400)

  const collection = await getPerformanceCollection(tenantDb)
  const users = await getCompanyPeople({ tenantDb, company })
  const existing = await collection.findOne({ _id: new mongoose.Types.ObjectId(String(id)), companyId: toObjectId(company?._id) })
  if (!existing) throw createError('Performance review not found', 404)

  const payload = buildReviewPayload(body, existing)
  if (!payload.cycle) throw createError('Review cycle is required', 400)
  if (!payload.employeeId) throw createError('Employee is required', 400)
  if (!payload.goal) throw createError('Goal is required', 400)

  const employee = users.find((person) => [person.id, person.userId, person.sourceId, person.employeeId, person.employeeCode, person.email].includes(payload.employeeId))
  const reviewer = users.find((person) => [person.id, person.userId, person.sourceId, person.employeeId, person.employeeCode, person.email].includes(payload.reviewerId))

  await collection.updateOne(
    { _id: existing._id },
    {
      $set: {
        companyId: toObjectId(company?._id),
        ...payload,
        employeeName: employee?.name || body.employeeName || existing.employeeName || '',
        employeeEmail: employee?.email || body.employeeEmail || existing.employeeEmail || '',
        reviewerName: reviewer?.name || body.reviewerName || existing.reviewerName || '',
        reviewerEmail: reviewer?.email || body.reviewerEmail || existing.reviewerEmail || '',
        updatedAt: new Date()
      }
    }
  )

  const fresh = await collection.findOne({ _id: existing._id })
  const item = enrichReview(toPlainReview(fresh), users)
  return {
    item,
    data: item,
    message: 'Performance review updated successfully'
  }
}

export const deletePerformanceReview = async ({ tenantDb, company }, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid performance review id', 400)

  const collection = await getPerformanceCollection(tenantDb)
  const existing = await collection.findOne({ _id: new mongoose.Types.ObjectId(String(id)), companyId: toObjectId(company?._id) })
  if (!existing) throw createError('Performance review not found', 404)

  await collection.deleteOne({ _id: existing._id })
  return {
    item: toPlainReview(existing),
    data: toPlainReview(existing),
    message: 'Performance review deleted successfully'
  }
}

export const archivePerformanceReview = async ({ tenantDb, company }, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid performance review id', 400)

  const collection = await getPerformanceCollection(tenantDb)
  const existing = await collection.findOne({ _id: new mongoose.Types.ObjectId(String(id)), companyId: toObjectId(company?._id) })
  if (!existing) throw createError('Performance review not found', 404)

  await collection.updateOne(
    { _id: existing._id },
    {
      $set: {
        archived: true,
        status: 'finalized',
        updatedAt: new Date()
      }
    }
  )

  const fresh = await collection.findOne({ _id: existing._id })
  const users = await getCompanyPeople({ tenantDb, company })
  const item = enrichReview(toPlainReview(fresh), users)
  return {
    item,
    data: item,
    message: 'Performance review archived successfully'
  }
}
