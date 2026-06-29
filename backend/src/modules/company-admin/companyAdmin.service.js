import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { Company } from '../../models/company.model.js'
import { RefreshToken } from '../../models/refreshToken.model.js'
import { User } from '../../models/user.model.js'

const HR_COLLECTION = 'hrUsers'
const VALID_STATUSES = new Set(['active', 'inactive', 'suspended', 'locked'])
const DEVELOPMENT_HR_PASSWORD = 'DevHr@123'
const ensuredTenantIndexes = new Set()

const createError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode })

const escapeRegex = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const normalizeEmail = (value = '') => String(value || '').trim().toLowerCase()
const normalizeAmount = (value = 0) => Math.max(0, Number(value) || 0)

const toSlug = (value = 'company') => {
  const slug = String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '')
  return slug || 'company'
}

const createDevelopmentSuffix = () => new mongoose.Types.ObjectId().toString().slice(-8)

const normalizeStatus = (value = 'active') => {
  const status = String(value || 'active').trim().toLowerCase()
  return VALID_STATUSES.has(status) ? status : 'active'
}

const toObjectId = (value) => {
  if (!value || !mongoose.Types.ObjectId.isValid(value)) return null
  return new mongoose.Types.ObjectId(String(value))
}

const toDateOrNull = (value) => {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value

  const text = String(value).trim()
  const ddmmyyyy = text.match(/^(\d{2})-(\d{2})-(\d{4})$/)
  if (ddmmyyyy) {
    const [, day, month, year] = ddmmyyyy
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
    return Number.isNaN(date.getTime()) ? null : date
  }

  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? null : date
}

const toDateInput = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

const ensureIndexes = async (tenantDb) => {
  const key = `${tenantDb.databaseName}.${HR_COLLECTION}`
  if (ensuredTenantIndexes.has(key)) return

  const collection = tenantDb.collection(HR_COLLECTION)
  await Promise.all([
    collection.createIndex({ email: 1 }),
    collection.createIndex({ loginEmail: 1 }),
    collection.createIndex({ phone: 1 }),
    collection.createIndex({ employeeCode: 1 }),
    collection.createIndex({ status: 1 }),
    collection.createIndex({ createdAt: -1 })
  ])
  ensuredTenantIndexes.add(key)
}

const getHrCollection = async (tenantDb) => {
  await ensureIndexes(tenantDb)
  return tenantDb.collection(HR_COLLECTION)
}

const buildHrPayload = (body = {}) => {
  const email = normalizeEmail(body.email)
  const loginEmail = normalizeEmail(body.loginEmail || body.email)
  const departmentId = String(body.departmentId || body.department || '').trim()

  return {
    name: String(body.name || '').trim(),
    email,
    loginEmail,
    phone: String(body.phone || '').trim(),
    employeeCode: String(body.employeeCode || '').trim().toUpperCase(),
    designation: String(body.designation || '').trim(),
    departmentId,
    departmentName: String(body.departmentName || body.departmentNameLabel || departmentId).trim(),
    role: String(body.role || body.hrRole || '').trim(),
    status: normalizeStatus(body.status),
    joiningDate: toDateOrNull(body.joiningDate),
    salaryAmount: normalizeAmount(body.salaryAmount || body.monthlySalary),
    monthlySalary: normalizeAmount(body.salaryAmount || body.monthlySalary),
    salaryCurrency: String(body.salaryCurrency || 'INR').trim().toUpperCase() || 'INR',
    salaryFrequency: String(body.salaryFrequency || 'monthly').trim().toLowerCase() || 'monthly',
    salaryEffectiveFrom: String(body.salaryEffectiveFrom || '').trim()
  }
}

const withDevelopmentDefaults = (payload = {}, company = {}) => {
  const suffix = createDevelopmentSuffix()
  const companySlug = toSlug(company?.companyCode || company?.companyName)
  const loginEmail = payload.loginEmail || payload.email || `hr.${companySlug}.${suffix}@dev.local`
  const departmentId = payload.departmentId || 'hr-ops'

  return {
    ...payload,
    name: payload.name || `HR ${suffix.toUpperCase()}`,
    email: payload.email || loginEmail,
    loginEmail,
    employeeCode: payload.employeeCode || `HR-${suffix.toUpperCase()}`,
    designation: payload.designation || 'HR',
    departmentId,
    departmentName: payload.departmentName || departmentId,
    role: payload.role || 'HR Admin',
    joiningDate: payload.joiningDate || new Date()
  }
}

const validateHrPayload = (_payload, { password = '' } = {}) => {
  if (String(password || '').trim() && String(password).length < 8) throw createError('Password must be at least 8 characters')
}

const toPlainHr = (doc) => {
  if (!doc) return null
  return {
    id: String(doc._id),
    _id: String(doc._id),
    userId: doc.userId ? String(doc.userId) : '',
    companyId: doc.companyId ? String(doc.companyId) : '',
    companyName: doc.companyName || '',
    name: doc.name || '',
    email: doc.email || '',
    loginEmail: doc.loginEmail || doc.email || '',
    phone: doc.phone || '',
    employeeCode: doc.employeeCode || '',
    designation: doc.designation || '',
    departmentId: doc.departmentId || doc.department || '',
    departmentName: doc.departmentName || doc.department || '',
    role: doc.role || doc.hrRole || '',
    status: doc.status || 'active',
    joiningDate: toDateInput(doc.joiningDate),
    salaryAmount: Number(doc.salaryAmount || doc.monthlySalary || 0),
    monthlySalary: Number(doc.monthlySalary || doc.salaryAmount || 0),
    salaryCurrency: doc.salaryCurrency || 'INR',
    salaryFrequency: doc.salaryFrequency || 'monthly',
    salaryEffectiveFrom: doc.salaryEffectiveFrom || '',
    createdAt: doc.createdAt || null,
    updatedAt: doc.updatedAt || doc.createdAt || null
  }
}

const buildTenantHrRecord = ({ payload, company, userId }) => ({
  userId: toObjectId(userId),
  companyId: toObjectId(company?._id),
  companyName: company?.companyName || '',
  name: payload.name,
  email: payload.email,
  loginEmail: payload.loginEmail,
  phone: payload.phone,
  employeeCode: payload.employeeCode,
  designation: payload.designation,
  department: payload.departmentId,
  departmentId: payload.departmentId,
  departmentName: payload.departmentName || payload.departmentId,
  role: payload.role,
  authRole: 'hr',
  status: payload.status,
  joiningDate: payload.joiningDate,
  salaryAmount: payload.salaryAmount,
  monthlySalary: payload.monthlySalary,
  salaryCurrency: payload.salaryCurrency,
  salaryFrequency: payload.salaryFrequency,
  salaryEffectiveFrom: payload.salaryEffectiveFrom
})

const assertTenantUnique = async (collection, payload, excludeId = null) => {
  const clauses = [
    payload.email ? { email: payload.email } : null,
    payload.loginEmail ? { loginEmail: payload.loginEmail } : null,
    payload.phone ? { phone: payload.phone } : null,
    payload.employeeCode ? { employeeCode: payload.employeeCode } : null
  ].filter(Boolean)

  if (clauses.length === 0) return

  const query = {
    $or: clauses
  }

  if (excludeId) {
    query._id = { $ne: toObjectId(excludeId) }
  }

  const conflict = await collection.findOne(query)
  if (!conflict) return

  if (conflict.email === payload.email) throw createError('This work email is already used by another HR', 409)
  if (conflict.loginEmail === payload.loginEmail) throw createError('This login email is already used by another HR', 409)
  if (conflict.phone === payload.phone) throw createError('This phone number is already used by another HR', 409)
  if (conflict.employeeCode === payload.employeeCode) throw createError('This employee code is already used by another HR', 409)
  throw createError('HR record already exists', 409)
}

const assertLoginEmailUnique = async (loginEmail, excludeUserId = null) => {
  if (!loginEmail) return

  const query = {
    $or: [
      { email: loginEmail },
      { loginEmail }
    ]
  }
  if (excludeUserId && mongoose.Types.ObjectId.isValid(excludeUserId)) {
    query._id = { $ne: toObjectId(excludeUserId) }
  }

  const existing = await User.findOne(query).select({ _id: 1 }).lean()
  if (existing) throw createError('This login email is already used by another account', 409)
}

export const listHRProfiles = async ({ tenantDb }, params = {}) => {
  const collection = await getHrCollection(tenantDb)
  const page = Math.max(1, Number(params.page) || 1)
  const limit = Math.min(500, Math.max(1, Number(params.limit) || 200))
  const query = {}
  const clauses = []
  const search = String(params.search || '').trim()
  const department = String(params.department || '').trim()
  const status = String(params.status || '').trim().toLowerCase()

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i')
    clauses.push({
      $or: [
        { name: regex },
        { email: regex },
        { loginEmail: regex },
        { phone: regex },
        { employeeCode: regex },
        { designation: regex },
        { role: regex }
      ]
    })
  }

  if (department && department !== 'all') query.departmentId = department
  if (status && status !== 'all') query.status = status
  if (clauses.length > 0) query.$and = clauses

  const [items, total] = await Promise.all([
    collection.find(query).sort({ createdAt: -1, updatedAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    collection.countDocuments(query)
  ])

  return {
    items: items.map(toPlainHr),
    data: items.map(toPlainHr),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  }
}

export const createHRProfile = async ({ tenantDb, company }, body = {}) => {
  const collection = await getHrCollection(tenantDb)
  const payload = withDevelopmentDefaults(buildHrPayload(body), company)
  const password = String(body.password || DEVELOPMENT_HR_PASSWORD)
  validateHrPayload(payload, { password })

  await assertTenantUnique(collection, payload)
  await assertLoginEmailUnique(payload.loginEmail)

  const user = await User.create({
    name: payload.name,
    email: payload.email || payload.loginEmail,
    loginEmail: payload.loginEmail,
    role: 'hr',
    passwordHash: await bcrypt.hash(password, 10),
    phone: payload.phone,
    employeeCode: payload.employeeCode,
    designation: payload.designation,
    department: payload.departmentId,
    joiningDate: payload.joiningDate,
    companyId: company._id,
    companyIds: [company._id],
    tokenVersion: 1,
    status: payload.status
  })

  try {
    const now = new Date()
    const record = buildTenantHrRecord({ payload, company, userId: user._id })
    const result = await collection.insertOne({
      ...record,
      createdAt: now,
      updatedAt: now
    })

    await Company.updateOne(
      { _id: company._id, tenantStatus: { $ne: 'suspended' } },
      { $set: { tenantStatus: 'ready' } }
    )

    const fresh = await collection.findOne({ _id: result.insertedId })
    return {
      item: toPlainHr(fresh),
      data: toPlainHr(fresh),
      message: 'HR record created successfully',
      developmentLogin: body.password ? undefined : { loginEmail: payload.loginEmail, password: DEVELOPMENT_HR_PASSWORD }
    }
  } catch (error) {
    await User.deleteOne({ _id: user._id })
    throw error
  }
}

export const updateHRProfile = async ({ tenantDb, company }, id, body = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid HR id')

  const collection = await getHrCollection(tenantDb)
  const existing = await collection.findOne({ _id: toObjectId(id) })
  if (!existing) throw createError('HR record not found', 404)

  const payload = withDevelopmentDefaults(buildHrPayload({ ...existing, ...body }), company)
  validateHrPayload(payload, { password: body.password })

  await assertTenantUnique(collection, payload, id)
  await assertLoginEmailUnique(payload.loginEmail, existing.userId)

  const now = new Date()
  const record = buildTenantHrRecord({ payload, company, userId: existing.userId })
  await collection.updateOne(
    { _id: existing._id },
    {
      $set: {
        ...record,
        updatedAt: now
      }
    }
  )

  if (existing.userId) {
    const userPatch = {
      name: payload.name,
      email: payload.email || payload.loginEmail,
      loginEmail: payload.loginEmail,
      status: payload.status,
      phone: payload.phone,
      employeeCode: payload.employeeCode,
      designation: payload.designation,
      department: payload.departmentId,
      joiningDate: payload.joiningDate,
      companyId: company._id,
      companyIds: [company._id]
    }

    const password = String(body.password || '').trim()
    if (password) {
      userPatch.passwordHash = await bcrypt.hash(password, 10)
      userPatch.$incTokenVersion = true
    }

    if (userPatch.$incTokenVersion) {
      delete userPatch.$incTokenVersion
      await User.updateOne({ _id: existing.userId, role: 'hr' }, { $set: userPatch, $inc: { tokenVersion: 1 } })
      await RefreshToken.deleteMany({ userId: existing.userId })
    } else {
      await User.updateOne({ _id: existing.userId, role: 'hr' }, { $set: userPatch })
    }
  }

  const fresh = await collection.findOne({ _id: existing._id })
  return { item: toPlainHr(fresh), data: toPlainHr(fresh), message: 'HR record updated successfully' }
}

export const deleteHRProfile = async ({ tenantDb }, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid HR id')

  const collection = await getHrCollection(tenantDb)
  const existing = await collection.findOne({ _id: toObjectId(id) })
  if (!existing) throw createError('HR record not found', 404)

  await collection.deleteOne({ _id: existing._id })

  if (existing.userId) {
    await User.deleteOne({ _id: existing.userId, role: 'hr' })
    await RefreshToken.deleteMany({ userId: existing.userId })
  }

  return { item: toPlainHr(existing), data: toPlainHr(existing), message: 'HR record deleted successfully' }
}

export const updateHRStatus = async ({ tenantDb }, id, status) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid HR id')

  const nextStatus = normalizeStatus(status)
  const collection = await getHrCollection(tenantDb)
  const existing = await collection.findOne({ _id: toObjectId(id) })
  if (!existing) throw createError('HR record not found', 404)

  await collection.updateOne(
    { _id: existing._id },
    {
      $set: {
        status: nextStatus,
        updatedAt: new Date()
      }
    }
  )

  if (existing.userId) {
    await User.updateOne({ _id: existing.userId, role: 'hr' }, { $set: { status: nextStatus } })
  }

  const fresh = await collection.findOne({ _id: existing._id })
  return { item: toPlainHr(fresh), data: toPlainHr(fresh), message: 'HR status updated successfully' }
}
