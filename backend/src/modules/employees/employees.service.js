import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { RefreshToken } from '../../models/refreshToken.model.js'
import { User } from '../../models/user.model.js'
import { getFeatureFlags } from '../feature-management/featureManagement.service.js'

const EMPLOYEE_COLLECTION = 'employees'
const VALID_STATUSES = new Set(['active', 'inactive', 'suspended', 'probation', 'resigned'])
const DEVELOPMENT_EMPLOYEE_PASSWORD = 'DevEmployee@123'
const ensuredTenantIndexes = new Set()

const createError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode })

const normalizeText = (value = '') => String(value || '').trim()
const normalizeLower = (value = '') => normalizeText(value).toLowerCase()
const normalizeUpper = (value = '') => normalizeText(value).toUpperCase()
const normalizeAmount = (value = 0) => Math.max(0, Number(value) || 0)

const toObjectId = (value) => {
  const id = normalizeText(value)
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null
}

const normalizeStatus = (value = 'active') => {
  const status = normalizeLower(value || 'active')
  return VALID_STATUSES.has(status) ? status : 'active'
}

const toPlainEmployee = (doc) => {
  if (!doc) return null
  const item = typeof doc.toObject === 'function' ? doc.toObject() : doc
  return {
    ...item,
    id: String(item._id),
    _id: String(item._id)
  }
}

const ensureIndexes = async (tenantDb) => {
  const key = `${tenantDb.databaseName}.${EMPLOYEE_COLLECTION}`
  if (ensuredTenantIndexes.has(key)) return

  const collection = tenantDb.collection(EMPLOYEE_COLLECTION)
  await Promise.all([
    collection.createIndex({ employeeId: 1 }, { unique: true, sparse: true }),
    collection.createIndex({ employeeCode: 1 }, { sparse: true }),
    collection.createIndex({ email: 1 }, { unique: true, sparse: true }),
    collection.createIndex({ phone: 1 }, { sparse: true }),
    collection.createIndex({ departmentId: 1 }),
    collection.createIndex({ managerId: 1 }),
    collection.createIndex({ status: 1 }),
    collection.createIndex({ createdAt: -1 })
  ])
  ensuredTenantIndexes.add(key)
}

const getEmployeeCollection = async (tenantDb) => {
  await ensureIndexes(tenantDb)
  return tenantDb.collection(EMPLOYEE_COLLECTION)
}

const assertEmployeeManagementEnabled = async (companyId) => {
  const flags = await getFeatureFlags(companyId)
  const enabled = Boolean(flags?.data?.value?.employee_management)
  if (!enabled) {
    throw createError('Employee management is disabled for this company', 403)
  }
}

const normalizeSearch = (value = '') => normalizeLower(value)

const buildEmployeePayload = (body = {}, existing = null) => {
  const name = normalizeText(body.name ?? existing?.name)
  const employeeId = normalizeUpper(body.employeeId ?? body.employeeCode ?? existing?.employeeId ?? existing?.employeeCode)
  const email = normalizeLower(body.email ?? existing?.email)
  const loginEmail = normalizeLower(body.loginEmail ?? body.email ?? existing?.loginEmail ?? existing?.email)
  const departmentId = normalizeText(body.departmentId ?? existing?.departmentId)
  const departmentName = normalizeText(body.departmentName ?? body.department ?? existing?.departmentName ?? existing?.department)
  const managerId = normalizeText(body.managerId ?? existing?.managerId)
  const managerName = normalizeText(body.managerName ?? existing?.managerName)
  const designation = normalizeText(body.designation ?? body.roleTitle ?? body.jobTitle ?? existing?.designation)
  const joiningDate = normalizeText(body.joiningDate ?? existing?.joiningDate)
  const status = normalizeStatus(body.status ?? existing?.status)

  return {
    employeeId,
    employeeCode: employeeId,
    name,
    fullName: name,
    employeeName: name,
    email,
    loginEmail,
    phone: normalizeText(body.phone ?? existing?.phone),
    address: normalizeText(body.address ?? existing?.address),
    gender: normalizeText(body.gender ?? existing?.gender),
    departmentId,
    department: departmentName,
    departmentName,
    managerId,
    managerName,
    designation,
    roleTitle: designation,
    jobTitle: designation,
    joiningDate,
    status,
    salaryAmount: normalizeAmount(body.salaryAmount ?? body.monthlySalary ?? existing?.salaryAmount ?? existing?.monthlySalary),
    monthlySalary: normalizeAmount(body.salaryAmount ?? body.monthlySalary ?? existing?.salaryAmount ?? existing?.monthlySalary),
    salaryCurrency: normalizeUpper(body.salaryCurrency ?? existing?.salaryCurrency ?? 'INR') || 'INR',
    salaryFrequency: normalizeLower(body.salaryFrequency ?? existing?.salaryFrequency ?? 'monthly') || 'monthly',
    salaryEffectiveFrom: normalizeText(body.salaryEffectiveFrom ?? existing?.salaryEffectiveFrom),
    role: normalizeLower(body.role ?? existing?.role ?? 'employee'),
    bankName: normalizeText(body.bankName ?? existing?.bankName),
    accountHolder: normalizeText(body.accountHolder ?? existing?.accountHolder),
    accountNumber: normalizeText(body.accountNumber ?? existing?.accountNumber),
    ifsc: normalizeUpper(body.ifsc ?? existing?.ifsc),
    emergencyName: normalizeText(body.emergencyName ?? existing?.emergencyName),
    emergencyRelation: normalizeText(body.emergencyRelation ?? existing?.emergencyRelation),
    emergencyPhone: normalizeText(body.emergencyPhone ?? existing?.emergencyPhone),
    source: normalizeText(body.source ?? existing?.source ?? 'admin')
  }
}

const validateEmployeePayload = (payload = {}) => {
  if (!payload.employeeId) throw createError('Employee ID is required', 400)
  if (!payload.name) throw createError('Name is required', 400)
  if (!payload.email) throw createError('Email is required', 400)
}

const validateEmployeeAccountPayload = (payload = {}, { password = '' } = {}) => {
  if (!payload.loginEmail) throw createError('Login email is required', 400)
  if (String(password || '').trim() && String(password).trim().length < 8) throw createError('Password must be at least 8 characters', 400)
}

const applySearch = (query = {}) => {
  const search = normalizeSearch(query.search)
  if (!search) return {}

  const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  return {
    $or: [
      { employeeId: regex },
      { employeeCode: regex },
      { name: regex },
      { fullName: regex },
      { employeeName: regex },
      { email: regex },
      { loginEmail: regex },
      { phone: regex },
      { designation: regex },
      { roleTitle: regex },
      { jobTitle: regex },
      { department: regex },
      { departmentName: regex },
      { managerName: regex }
    ]
  }
}

const findDuplicate = async (collection, payload, excludeId = null) => {
  const clauses = []
  if (payload.employeeId) {
    clauses.push({ employeeId: payload.employeeId }, { employeeCode: payload.employeeId })
  }
  if (payload.email) clauses.push({ email: payload.email }, { loginEmail: payload.email })
  if (payload.loginEmail) clauses.push({ email: payload.loginEmail }, { loginEmail: payload.loginEmail })
  if (payload.phone) clauses.push({ phone: payload.phone })
  if (clauses.length === 0) return null

  const query = { $or: clauses }
  if (excludeId) {
    query._id = { $ne: excludeId }
  }

  return collection.findOne(query)
}

const assertLoginEmailUnique = async (loginEmail, excludeUserId = null) => {
  if (!loginEmail) return
  const query = { $or: [{ email: loginEmail }, { loginEmail }] }
  if (excludeUserId && mongoose.Types.ObjectId.isValid(excludeUserId)) {
    query._id = { $ne: toObjectId(excludeUserId) }
  }
  const existing = await User.findOne(query).select({ _id: 1 }).lean()
  if (existing) throw createError('Login email already exists on another account', 409)
}

export const listEmployees = async ({ tenantDb, company }, query = {}) => {
  await assertEmployeeManagementEnabled(company?._id)
  const collection = await getEmployeeCollection(tenantDb)
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(1000, Math.max(1, Number(query.limit) || 20))
  const status = normalizeLower(query.status || 'all')
  const departmentId = normalizeText(query.departmentId || query.department || '')
  const managerId = normalizeText(query.managerId || query.manager || '')

  const mongoQuery = {
    ...applySearch(query)
  }

  if (status && status !== 'all') mongoQuery.status = status
  if (departmentId && departmentId !== 'all') mongoQuery.departmentId = departmentId
  if (managerId && managerId !== 'all') mongoQuery.managerId = managerId

  const [items, total] = await Promise.all([
    collection.find(mongoQuery).sort({ createdAt: -1, employeeId: 1 }).skip((page - 1) * limit).limit(limit).toArray(),
    collection.countDocuments(mongoQuery)
  ])

  const rows = items.map((item) => toPlainEmployee(item))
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

export const getEmployeeById = async ({ tenantDb, company }, id) => {
  await assertEmployeeManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) {
    throw createError('Invalid employee id', 400)
  }

  const collection = await getEmployeeCollection(tenantDb)
  const employee = await collection.findOne({ _id: lookupId })
  if (!employee) {
    throw createError('Employee not found', 404)
  }

  return { item: toPlainEmployee(employee) }
}

export const createEmployee = async ({ tenantDb, company }, body = {}) => {
  await assertEmployeeManagementEnabled(company?._id)
  const collection = await getEmployeeCollection(tenantDb)
  const payload = buildEmployeePayload(body)
  validateEmployeePayload(payload)
  validateEmployeeAccountPayload(payload, { password: body.password })

  const duplicate = await findDuplicate(collection, payload)
  if (duplicate) {
    if (duplicate.employeeId === payload.employeeId || duplicate.employeeCode === payload.employeeId) {
      throw createError('Employee ID already exists', 409)
    }
    if (duplicate.email === payload.email || duplicate.loginEmail === payload.email) {
      throw createError('Email already exists', 409)
    }
    if (payload.phone && duplicate.phone === payload.phone) {
      throw createError('Phone already exists', 409)
    }
  }

  await assertLoginEmailUnique(payload.loginEmail)

  const password = String(body.password || DEVELOPMENT_EMPLOYEE_PASSWORD)
  const user = await User.create({
    name: payload.name,
    email: payload.email || payload.loginEmail,
    loginEmail: payload.loginEmail,
    role: 'employee',
    passwordHash: await bcrypt.hash(password, 10),
    phone: payload.phone,
    employeeCode: payload.employeeCode,
    designation: payload.designation,
    department: payload.departmentId,
    joiningDate: payload.joiningDate || null,
    companyId: company._id,
    companyIds: [company._id],
    tokenVersion: 1,
    status: payload.status
  })

  try {
    const now = new Date()
    const result = await collection.insertOne({
      ...payload,
      userId: user._id,
      companyId: company?._id || null,
      companyName: company?.companyName || '',
      createdAt: now,
      updatedAt: now
    })

    const employee = await collection.findOne({ _id: result.insertedId })
    const item = toPlainEmployee(employee)
    return {
      item,
      data: item,
      message: 'Employee created successfully',
      developmentLogin: body.password ? undefined : { loginEmail: payload.loginEmail, password: DEVELOPMENT_EMPLOYEE_PASSWORD }
    }
  } catch (error) {
    await User.deleteOne({ _id: user._id })
    throw error
  }
}

export const updateEmployee = async ({ tenantDb, company }, id, body = {}) => {
  await assertEmployeeManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) {
    throw createError('Invalid employee id', 400)
  }

  const collection = await getEmployeeCollection(tenantDb)
  const existing = await collection.findOne({ _id: lookupId })
  if (!existing) {
    throw createError('Employee not found', 404)
  }

  const payload = buildEmployeePayload(body, existing)
  validateEmployeePayload(payload)
  validateEmployeeAccountPayload(payload, { password: body.password })

  const duplicate = await findDuplicate(collection, payload, lookupId)
  if (duplicate) {
    if (duplicate.employeeId === payload.employeeId || duplicate.employeeCode === payload.employeeId) {
      throw createError('Employee ID already exists', 409)
    }
    if (duplicate.email === payload.email || duplicate.loginEmail === payload.email) {
      throw createError('Email already exists', 409)
    }
    if (payload.phone && duplicate.phone === payload.phone) {
      throw createError('Phone already exists', 409)
    }
  }

  await assertLoginEmailUnique(payload.loginEmail, existing.userId)

  const now = new Date()
  await collection.updateOne(
    { _id: lookupId },
    {
      $set: {
        ...payload,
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
      joiningDate: payload.joiningDate || null,
      companyId: company._id,
      companyIds: [company._id]
    }

    const password = normalizeText(body.password)
    if (password) {
      userPatch.passwordHash = await bcrypt.hash(password, 10)
      await User.updateOne({ _id: existing.userId, role: 'employee' }, { $set: userPatch, $inc: { tokenVersion: 1 } })
      await RefreshToken.deleteMany({ userId: existing.userId })
    } else {
      await User.updateOne({ _id: existing.userId, role: 'employee' }, { $set: userPatch })
    }
  }

  const employee = await collection.findOne({ _id: lookupId })
  return {
    item: toPlainEmployee(employee),
    data: toPlainEmployee(employee),
    message: 'Employee updated successfully'
  }
}

export const updateEmployeeStatus = async ({ tenantDb, company }, id, status = '') => {
  await assertEmployeeManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) {
    throw createError('Invalid employee id', 400)
  }

  const collection = await getEmployeeCollection(tenantDb)
  const existing = await collection.findOne({ _id: lookupId })
  if (!existing) {
    throw createError('Employee not found', 404)
  }

  const nextStatus = normalizeStatus(status)
  const now = new Date()
  await collection.updateOne(
    { _id: lookupId },
    {
      $set: {
        status: nextStatus,
        updatedAt: now
      }
    }
  )

  if (existing.userId) {
    await User.updateOne({ _id: existing.userId, role: 'employee' }, { $set: { status: nextStatus } })
  }

  const employee = await collection.findOne({ _id: lookupId })
  return {
    item: toPlainEmployee(employee),
    data: toPlainEmployee(employee),
    message: `Employee ${nextStatus === 'active' ? 'activated' : 'deactivated'} successfully`
  }
}

export const deleteEmployee = async ({ tenantDb, company }, id) => {
  await assertEmployeeManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) {
    throw createError('Invalid employee id', 400)
  }

  const collection = await getEmployeeCollection(tenantDb)
  const existing = await collection.findOne({ _id: lookupId })
  if (!existing) {
    throw createError('Employee not found', 404)
  }

  await collection.deleteOne({ _id: lookupId })
  if (existing.userId) {
    await User.deleteOne({ _id: existing.userId, role: 'employee' })
    await RefreshToken.deleteMany({ userId: existing.userId })
  }
  const item = toPlainEmployee(existing)
  return {
    item,
    data: item,
    message: 'Employee deleted successfully'
  }
}
