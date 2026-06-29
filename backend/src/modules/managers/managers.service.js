import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { RefreshToken } from '../../models/refreshToken.model.js'
import { User } from '../../models/user.model.js'

const MANAGER_COLLECTION = 'managers'
const EMPLOYEE_COLLECTION = 'employees'
const VALID_STATUSES = new Set(['active', 'inactive', 'suspended', 'locked'])
const DEVELOPMENT_MANAGER_PASSWORD = 'DevManager@123'
const ensuredTenantIndexes = new Set()

const createError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode })
const normalizeText = (value = '') => String(value || '').trim()
const normalizeEmail = (value = '') => normalizeText(value).toLowerCase()
const normalizeUpper = (value = '') => normalizeText(value).toUpperCase()
const normalizeAmount = (value = 0) => Math.max(0, Number(value) || 0)

const normalizeStatus = (value = 'active') => {
  const status = normalizeText(value || 'active').toLowerCase()
  return VALID_STATUSES.has(status) ? status : 'active'
}

const toObjectId = (value) => {
  if (!value || !mongoose.Types.ObjectId.isValid(value)) return null
  return new mongoose.Types.ObjectId(String(value))
}

const escapeRegex = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const toDateOrNull = (value) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const toDateInput = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

const ensureIndexes = async (tenantDb) => {
  const key = `${tenantDb.databaseName}.${MANAGER_COLLECTION}`
  if (ensuredTenantIndexes.has(key)) return

  const collection = tenantDb.collection(MANAGER_COLLECTION)
  await Promise.all([
    collection.createIndex({ email: 1 }),
    collection.createIndex({ loginEmail: 1 }),
    collection.createIndex({ phone: 1 }),
    collection.createIndex({ employeeCode: 1 }),
    collection.createIndex({ departmentId: 1 }),
    collection.createIndex({ status: 1 }),
    collection.createIndex({ createdAt: -1 })
  ])
  ensuredTenantIndexes.add(key)
}

const getManagerCollection = async (tenantDb) => {
  await ensureIndexes(tenantDb)
  return tenantDb.collection(MANAGER_COLLECTION)
}

const buildManagerPayload = (body = {}) => {
  const email = normalizeEmail(body.email)
  const loginEmail = normalizeEmail(body.loginEmail || body.email)
  const departmentId = normalizeText(body.departmentId || body.department || '')
  const assignedEmployeeIds = Array.isArray(body.assignedEmployeeIds)
    ? [...new Set(body.assignedEmployeeIds.map((item) => normalizeText(item)).filter(Boolean))]
    : []

  return {
    name: normalizeText(body.name),
    email,
    loginEmail,
    phone: normalizeText(body.phone),
    employeeCode: normalizeUpper(body.employeeCode || body.managerCode),
    designation: normalizeText(body.designation),
    departmentId,
    departmentName: normalizeText(body.departmentName || body.departmentNameLabel || departmentId),
    status: normalizeStatus(body.status),
    joiningDate: toDateOrNull(body.joiningDate) || new Date(),
    salaryAmount: normalizeAmount(body.salaryAmount || body.monthlySalary),
    monthlySalary: normalizeAmount(body.salaryAmount || body.monthlySalary),
    salaryCurrency: normalizeUpper(body.salaryCurrency || 'INR') || 'INR',
    salaryFrequency: normalizeText(body.salaryFrequency || 'monthly').toLowerCase() || 'monthly',
    salaryEffectiveFrom: normalizeText(body.salaryEffectiveFrom || ''),
    assignedEmployeeIds
  }
}

const validateManagerPayload = (payload = {}, { password = '' } = {}) => {
  if (!payload.name) throw createError('Manager name is required')
  if (!payload.email) throw createError('Work email is required')
  if (!payload.loginEmail) throw createError('Login email is required')
  if (String(password || '').trim() && String(password).trim().length < 8) throw createError('Password must be at least 8 characters')
}

const toPlainManager = (doc) => {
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
    status: doc.status || 'active',
    joiningDate: toDateInput(doc.joiningDate),
    salaryAmount: Number(doc.salaryAmount || doc.monthlySalary || 0),
    monthlySalary: Number(doc.monthlySalary || doc.salaryAmount || 0),
    salaryCurrency: doc.salaryCurrency || 'INR',
    salaryFrequency: doc.salaryFrequency || 'monthly',
    salaryEffectiveFrom: doc.salaryEffectiveFrom || '',
    assignedEmployeeIds: Array.isArray(doc.assignedEmployeeIds) ? doc.assignedEmployeeIds.map((item) => String(item)) : [],
    createdAt: doc.createdAt || null,
    updatedAt: doc.updatedAt || doc.createdAt || null
  }
}

const buildTenantManagerRecord = ({ payload, company, userId }) => ({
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
  status: payload.status,
  joiningDate: payload.joiningDate,
  salaryAmount: payload.salaryAmount,
  monthlySalary: payload.monthlySalary,
  salaryCurrency: payload.salaryCurrency,
  salaryFrequency: payload.salaryFrequency,
  salaryEffectiveFrom: payload.salaryEffectiveFrom,
  assignedEmployeeIds: payload.assignedEmployeeIds
})

const assertTenantUnique = async (collection, payload, excludeId = null) => {
  const clauses = [
    payload.email ? { email: payload.email } : null,
    payload.loginEmail ? { loginEmail: payload.loginEmail } : null,
    payload.phone ? { phone: payload.phone } : null,
    payload.employeeCode ? { employeeCode: payload.employeeCode } : null
  ].filter(Boolean)

  if (clauses.length === 0) return
  const query = { $or: clauses }
  if (excludeId) query._id = { $ne: toObjectId(excludeId) }

  const conflict = await collection.findOne(query)
  if (!conflict) return

  if (conflict.email === payload.email) throw createError('This work email is already used by another manager', 409)
  if (conflict.loginEmail === payload.loginEmail) throw createError('This login email is already used by another manager', 409)
  if (conflict.phone === payload.phone) throw createError('This phone number is already used by another manager', 409)
  if (conflict.employeeCode === payload.employeeCode) throw createError('This employee code is already used by another manager', 409)
  throw createError('Manager record already exists', 409)
}

const assertLoginEmailUnique = async (loginEmail, excludeUserId = null) => {
  if (!loginEmail) return
  const query = { $or: [{ email: loginEmail }, { loginEmail }] }
  if (excludeUserId && mongoose.Types.ObjectId.isValid(excludeUserId)) {
    query._id = { $ne: toObjectId(excludeUserId) }
  }

  const existing = await User.findOne(query).select({ _id: 1 }).lean()
  if (existing) throw createError('This login email is already used by another account', 409)
}

const syncAssignedEmployees = async (tenantDb, managerRecord, assignedEmployeeIds = []) => {
  const employeeCollection = tenantDb.collection(EMPLOYEE_COLLECTION)
  const nextIds = [...new Set((assignedEmployeeIds || []).map((item) => normalizeText(item)).filter(Boolean))]
  const managerId = String(managerRecord?._id || '')
  const managerName = managerRecord?.name || ''

  await employeeCollection.updateMany(
    { managerId },
    { $set: { managerId: '', managerName: '', updatedAt: new Date() } }
  )

  if (nextIds.length === 0) return

  await employeeCollection.updateMany(
    {
      $or: [
        { employeeId: { $in: nextIds } },
        { employeeCode: { $in: nextIds } },
        { _id: { $in: nextIds.map((item) => toObjectId(item)).filter(Boolean) } }
      ]
    },
    { $set: { managerId, managerName, updatedAt: new Date() } }
  )
}

export const listManagers = async ({ tenantDb }, params = {}) => {
  const collection = await getManagerCollection(tenantDb)
  const page = Math.max(1, Number(params.page) || 1)
  const limit = Math.min(500, Math.max(1, Number(params.limit) || 200))
  const query = {}
  const clauses = []
  const search = normalizeText(params.search)
  const department = normalizeText(params.departmentId || params.department)
  const status = normalizeText(params.status).toLowerCase()

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i')
    clauses.push({
      $or: [
        { name: regex },
        { email: regex },
        { loginEmail: regex },
        { phone: regex },
        { employeeCode: regex },
        { designation: regex }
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

  const rows = items.map(toPlainManager)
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

export const getManagerById = async ({ tenantDb }, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid manager id')
  const collection = await getManagerCollection(tenantDb)
  const item = await collection.findOne({ _id: toObjectId(id) })
  if (!item) throw createError('Manager record not found', 404)
  const data = toPlainManager(item)
  return { item: data, data }
}

export const createManager = async ({ tenantDb, company }, body = {}) => {
  const collection = await getManagerCollection(tenantDb)
  const payload = buildManagerPayload(body)
  const password = String(body.password || DEVELOPMENT_MANAGER_PASSWORD)

  validateManagerPayload(payload, { password })
  await assertTenantUnique(collection, payload)
  await assertLoginEmailUnique(payload.loginEmail)

  const user = await User.create({
    name: payload.name,
    email: payload.email || payload.loginEmail,
    loginEmail: payload.loginEmail,
    role: 'manager',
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
    const result = await collection.insertOne({
      ...buildTenantManagerRecord({ payload, company, userId: user._id }),
      createdAt: now,
      updatedAt: now
    })

    const fresh = await collection.findOne({ _id: result.insertedId })
    await syncAssignedEmployees(tenantDb, fresh, payload.assignedEmployeeIds)
    const reloaded = await collection.findOne({ _id: result.insertedId })
    const data = toPlainManager(reloaded)
    return {
      item: data,
      data,
      message: 'Manager created successfully',
      developmentLogin: body.password ? undefined : { loginEmail: payload.loginEmail, password: DEVELOPMENT_MANAGER_PASSWORD }
    }
  } catch (error) {
    await User.deleteOne({ _id: user._id })
    throw error
  }
}

export const updateManager = async ({ tenantDb, company }, id, body = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid manager id')
  const collection = await getManagerCollection(tenantDb)
  const existing = await collection.findOne({ _id: toObjectId(id) })
  if (!existing) throw createError('Manager record not found', 404)

  const payload = buildManagerPayload({ ...existing, ...body })
  validateManagerPayload(payload, { password: body.password })
  await assertTenantUnique(collection, payload, id)
  await assertLoginEmailUnique(payload.loginEmail, existing.userId)

  await collection.updateOne(
    { _id: existing._id },
    {
      $set: {
        ...buildTenantManagerRecord({ payload, company, userId: existing.userId }),
        updatedAt: new Date()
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

    const password = normalizeText(body.password)
    if (password) {
      userPatch.passwordHash = await bcrypt.hash(password, 10)
      await User.updateOne({ _id: existing.userId, role: 'manager' }, { $set: userPatch, $inc: { tokenVersion: 1 } })
      await RefreshToken.deleteMany({ userId: existing.userId })
    } else {
      await User.updateOne({ _id: existing.userId, role: 'manager' }, { $set: userPatch })
    }
  }

  const fresh = await collection.findOne({ _id: existing._id })
  await syncAssignedEmployees(tenantDb, fresh, payload.assignedEmployeeIds)
  const reloaded = await collection.findOne({ _id: existing._id })
  const data = toPlainManager(reloaded)
  return { item: data, data, message: 'Manager updated successfully' }
}

export const updateManagerStatus = async ({ tenantDb }, id, status = '') => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid manager id')
  const collection = await getManagerCollection(tenantDb)
  const existing = await collection.findOne({ _id: toObjectId(id) })
  if (!existing) throw createError('Manager record not found', 404)

  const nextStatus = normalizeStatus(status)
  await collection.updateOne(
    { _id: existing._id },
    { $set: { status: nextStatus, updatedAt: new Date() } }
  )

  if (existing.userId) {
    await User.updateOne({ _id: existing.userId, role: 'manager' }, { $set: { status: nextStatus } })
  }

  const fresh = await collection.findOne({ _id: existing._id })
  const data = toPlainManager(fresh)
  return { item: data, data, message: 'Manager status updated successfully' }
}

export const assignManagerEmployees = async ({ tenantDb }, id, body = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid manager id')
  const collection = await getManagerCollection(tenantDb)
  const existing = await collection.findOne({ _id: toObjectId(id) })
  if (!existing) throw createError('Manager record not found', 404)

  const assignedEmployeeIds = Array.isArray(body.assignedEmployeeIds || body.assignedEmployees)
    ? [...new Set((body.assignedEmployeeIds || body.assignedEmployees).map((item) => normalizeText(item)).filter(Boolean))]
    : []

  await collection.updateOne(
    { _id: existing._id },
    { $set: { assignedEmployeeIds, updatedAt: new Date() } }
  )
  const fresh = await collection.findOne({ _id: existing._id })
  await syncAssignedEmployees(tenantDb, fresh, assignedEmployeeIds)
  const reloaded = await collection.findOne({ _id: existing._id })
  const data = toPlainManager(reloaded)
  return { item: data, data, message: 'Team assignment updated successfully' }
}

export const deleteManager = async ({ tenantDb }, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid manager id')
  const collection = await getManagerCollection(tenantDb)
  const existing = await collection.findOne({ _id: toObjectId(id) })
  if (!existing) throw createError('Manager record not found', 404)

  await syncAssignedEmployees(tenantDb, existing, [])
  await collection.deleteOne({ _id: existing._id })

  if (existing.userId) {
    await User.deleteOne({ _id: existing.userId, role: 'manager' })
    await RefreshToken.deleteMany({ userId: existing.userId })
  }

  const data = toPlainManager(existing)
  return { item: data, data, message: 'Manager deleted successfully' }
}
