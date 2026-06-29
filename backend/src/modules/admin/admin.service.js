import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { Admin } from '../../models/admin.model.js'
import { Company } from '../../models/company.model.js'
import { getTenantConnectionForCompany } from '../../config/tenantDb.js'
import { RefreshToken } from '../../models/refreshToken.model.js'
import { User } from '../../models/user.model.js'
import { AdminRole } from '../../models/adminRole.model.js'

const normalizeCompanyIds = (value) => {
  const list = Array.isArray(value) ? value : value ? [value] : []
  return [...new Set(list.map((item) => String(item)).filter(Boolean))]
    .filter((item) => mongoose.Types.ObjectId.isValid(item))
}

const toDateOrNull = (value) => {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const joinCompanyNames = (companyIds = [], companies = []) => {
  const byId = new Map(companies.map((company) => [String(company._id), company.companyName]))
  return companyIds.map((id) => byId.get(String(id))).filter(Boolean).join(', ')
}

const resolveAdminCompanyIds = (admin) => {
  const ids = normalizeCompanyIds(admin.companyIds)
  if (ids.length > 0) return ids
  if (admin.companyId && mongoose.Types.ObjectId.isValid(admin.companyId)) return [String(admin.companyId)]
  return []
}

const syncLegacyAdminProfiles = async () => {
  const users = await User.find({ role: 'admin' }).lean()
  const existing = await Admin.find({ userId: { $in: users.map((user) => user._id) } }).select({ userId: 1 }).lean()
  const existingIds = new Set(existing.map((item) => String(item.userId)))
  const missing = users.filter((user) => !existingIds.has(String(user._id)))

  if (missing.length === 0) return

  await Admin.insertMany(
    missing.map((user) => ({
      userId: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      secondaryPhone: user.secondaryPhone || '',
      address: user.address || '',
      aadhaarNumber: user.aadhaarNumber || '',
      panNumber: user.panNumber || '',
      employeeCode: user.employeeCode || '',
      designation: user.designation || '',
      department: user.department || '',
      gender: user.gender || '',
      dateOfBirth: user.dateOfBirth || null,
      joiningDate: user.joiningDate || null,
      emergencyContactName: user.emergencyContactName || '',
      emergencyContactPhone: user.emergencyContactPhone || '',
      notes: user.notes || '',
      companyId: user.companyId || null,
      companyIds: user.companyIds || [],
      status: user.status || 'active',
      lastLogin: user.lastLogin || null,
      activityLogs: []
    }))
  )

  const inserted = await Admin.find({ userId: { $in: missing.map((user) => user._id) } }).lean()
  await Promise.all(inserted.map((admin) => syncAdminToTenants(admin)))
}

const toPlainAdmin = async (adminDoc) => {
  if (!adminDoc) return null
  const admin = typeof adminDoc.toObject === 'function' ? adminDoc.toObject() : adminDoc
  const companyIds = resolveAdminCompanyIds(admin)
  const companyObjectIds = companyIds.map((id) => new mongoose.Types.ObjectId(id))
  const companies = companyObjectIds.length ? await Company.find({ _id: { $in: companyObjectIds } }).select({ companyName: 1, companyCode: 1 }).lean() : []

  return {
    id: String(admin._id),
    _id: String(admin._id),
    userId: admin.userId ? String(admin.userId) : '',
    name: admin.name,
    email: admin.email,
    phone: admin.phone || '',
    secondaryPhone: admin.secondaryPhone || '',
    address: admin.address || '',
    aadhaarNumber: admin.aadhaarNumber || '',
    panNumber: admin.panNumber || '',
    employeeCode: admin.employeeCode || '',
    designation: admin.designation || '',
    department: admin.department || '',
    gender: admin.gender || '',
    dateOfBirth: admin.dateOfBirth ? new Date(admin.dateOfBirth).toISOString().slice(0, 10) : '',
    joiningDate: admin.joiningDate ? new Date(admin.joiningDate).toISOString().slice(0, 10) : '',
    emergencyContactName: admin.emergencyContactName || '',
    emergencyContactPhone: admin.emergencyContactPhone || '',
    notes: admin.notes || '',
    companyId: admin.companyId ? String(admin.companyId) : '',
    companyIds,
    companyName: admin.companyId ? joinCompanyNames([String(admin.companyId)], companies) : joinCompanyNames(companyIds, companies),
    companyNames: joinCompanyNames(companyIds, companies),
    role: admin.role,
    status: admin.status,
    lastLogin: admin.lastLogin || null,
    createdAt: admin.createdAt,
    updatedAt: admin.updatedAt,
    activityLogs: Array.isArray(admin.activityLogs)
      ? admin.activityLogs.map((log) => ({
          _id: String(log._id || ''),
          module: log.module || 'Admin Management',
          action: log.action || '',
          description: log.description || '',
          dateTime: log.dateTime || new Date().toISOString(),
          actorName: log.actorName || 'Super Admin'
        }))
      : []
  }
}

const addActivityLog = async (adminId, { module = 'Admin Management', action, description, actorName = 'Super Admin' }) => {
  await Admin.updateOne(
    { _id: adminId },
    {
      $push: {
        activityLogs: {
          module,
          action,
          description,
          actorName,
          dateTime: new Date()
        }
      }
    }
  )
}

const buildTenantAdminRecord = (admin) => ({
  userId: new mongoose.Types.ObjectId(String(admin.userId)),
  name: admin.name,
  email: admin.email,
  phone: admin.phone || '',
  secondaryPhone: admin.secondaryPhone || '',
  address: admin.address || '',
  aadhaarNumber: admin.aadhaarNumber || '',
  panNumber: admin.panNumber || '',
  employeeCode: admin.employeeCode || '',
  designation: admin.designation || '',
  department: admin.department || '',
  gender: admin.gender || '',
  dateOfBirth: admin.dateOfBirth || null,
  joiningDate: admin.joiningDate || null,
  emergencyContactName: admin.emergencyContactName || '',
  emergencyContactPhone: admin.emergencyContactPhone || '',
  notes: admin.notes || '',
  companyId: admin.companyId ? new mongoose.Types.ObjectId(String(admin.companyId)) : null,
  companyIds: (admin.companyIds || []).map((id) => new mongoose.Types.ObjectId(String(id))),
  status: admin.status || 'active',
  lastLogin: admin.lastLogin || null,
  activityLogs: Array.isArray(admin.activityLogs) ? admin.activityLogs : []
})

const syncAdminToTenants = async (admin) => {
  const adminData = typeof admin?.toObject === 'function' ? admin.toObject() : admin
  const companyIds = resolveAdminCompanyIds(adminData)
  if (companyIds.length === 0) return

  await Promise.all(companyIds.map(async (companyId) => {
    const tenantConnection = await getTenantConnectionForCompany(companyId)
    const tenantPayload = buildTenantAdminRecord({ ...adminData, companyId, companyIds })
    await tenantConnection.db.collection('admins').updateOne(
      { userId: tenantPayload.userId },
      {
        $set: {
          ...tenantPayload,
          updatedAt: new Date()
        },
        $setOnInsert: {
          createdAt: new Date()
        }
      },
      { upsert: true }
    )
  }))
}

const removeAdminFromTenants = async (admin) => {
  const adminData = typeof admin?.toObject === 'function' ? admin.toObject() : admin
  const companyIds = resolveAdminCompanyIds(adminData)
  if (companyIds.length === 0) return

  await Promise.all(companyIds.map(async (companyId) => {
    const tenantConnection = await getTenantConnectionForCompany(companyId)
    await tenantConnection.db.collection('admins').deleteOne({
      userId: new mongoose.Types.ObjectId(String(adminData.userId))
    })
  }))
}

const buildAdminPayload = (body = {}) => ({
  name: String(body.name || '').trim(),
  email: String(body.email || '').trim().toLowerCase(),
  phone: String(body.phone || '').trim(),
  secondaryPhone: String(body.secondaryPhone || '').trim(),
  address: String(body.address || '').trim(),
  aadhaarNumber: String(body.aadhaarNumber || '').trim(),
  panNumber: String(body.panNumber || '').trim().toUpperCase(),
  employeeCode: String(body.employeeCode || '').trim(),
  designation: String(body.designation || '').trim(),
  department: String(body.department || '').trim(),
  gender: String(body.gender || '').trim(),
  dateOfBirth: toDateOrNull(body.dateOfBirth),
  joiningDate: toDateOrNull(body.joiningDate),
  emergencyContactName: String(body.emergencyContactName || '').trim(),
  emergencyContactPhone: String(body.emergencyContactPhone || '').trim(),
  notes: String(body.notes || '').trim(),
  companyId: String(body.companyId || '').trim(),
  companyIds: normalizeCompanyIds(body.companyIds),
  status: String(body.status || 'active').trim().toLowerCase()
})

export const listAdmins = async ({ page = 1, limit = 10, search = '', status = 'all', company = 'all' } = {}) => {
  await syncLegacyAdminProfiles()
  const pageNumber = Math.max(1, Number(page) || 1)
  const pageSize = Math.max(1, Number(limit) || 10)
  const query = {}
  const andClauses = []

  if (search) {
    andClauses.push({
      $or: [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { employeeCode: { $regex: search, $options: 'i' } }
      ]
    })
  }

  if (status && status !== 'all') query.status = status
  if (company && company !== 'all') {
    andClauses.push({
      $or: [
        { companyId: company },
        { companyIds: company }
      ]
    })
  }

  if (andClauses.length > 0) {
    query.$and = andClauses
  }

  const [items, total] = await Promise.all([
    Admin.find(query).sort({ createdAt: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize),
    Admin.countDocuments(query)
  ])

  return {
    items: await Promise.all(items.map((item) => toPlainAdmin(item))),
    pagination: {
      page: pageNumber,
      limit: pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize))
    }
  }
}

export const getAdminById = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('Invalid admin id'), { statusCode: 400 })
  }

  const admin = await Admin.findById(id)
  if (!admin) {
    throw Object.assign(new Error('Admin not found'), { statusCode: 404 })
  }

  return { item: await toPlainAdmin(admin) }
}

export const createAdmin = async (body, actor = {}) => {
  const payload = buildAdminPayload(body)
  if (!payload.name || !payload.email || !payload.companyId) {
    throw Object.assign(new Error('Missing required admin fields'), { statusCode: 400 })
  }

  if (!String(body.password || '').trim()) {
    throw Object.assign(new Error('Password is required'), { statusCode: 400 })
  }

  const aadhaarDigits = payload.aadhaarNumber.replace(/\D/g, '')
  if (aadhaarDigits && aadhaarDigits.length !== 12) {
    throw Object.assign(new Error('Aadhaar number must be 12 digits'), { statusCode: 400 })
  }

  const panPattern = /^[A-Z]{5}[0-9]{4}[A-Z]$/
  if (payload.panNumber && !panPattern.test(payload.panNumber)) {
    throw Object.assign(new Error('PAN number format is invalid'), { statusCode: 400 })
  }

  const companyExists = await Company.exists({ _id: payload.companyId })
  if (!companyExists) {
    throw Object.assign(new Error('Selected company not found'), { statusCode: 404 })
  }

  const existing = await User.findOne({ email: payload.email })
  if (existing) {
    throw Object.assign(new Error('Email already exists'), { statusCode: 409 })
  }

  const companyIds = payload.companyIds.length ? payload.companyIds : [payload.companyId]
  const user = await User.create({
    name: payload.name,
    email: payload.email,
    role: 'admin',
    passwordHash: await bcrypt.hash(String(body.password), 10),
    tokenVersion: 1,
    status: payload.status || 'active',
    phone: payload.phone,
    secondaryPhone: payload.secondaryPhone,
    address: payload.address,
    aadhaarNumber: payload.aadhaarNumber,
    panNumber: payload.panNumber,
    employeeCode: payload.employeeCode,
    designation: payload.designation,
    department: payload.department,
    gender: payload.gender,
    dateOfBirth: payload.dateOfBirth,
    joiningDate: payload.joiningDate,
    emergencyContactName: payload.emergencyContactName,
    emergencyContactPhone: payload.emergencyContactPhone,
    notes: payload.notes,
    companyId: payload.companyId,
    companyIds
  })

  const admin = await Admin.create({
    ...payload,
    userId: user._id,
    companyId: payload.companyId,
    companyIds,
    role: 'COMPANY_ADMIN',
    status: payload.status || 'active'
  })

  await addActivityLog(admin._id, {
    action: 'ADMIN_CREATED',
    description: `Admin ${admin.name} was created.`,
    actorName: actor.actorName || 'Super Admin'
  })

  await syncAdminToTenants(admin)

  const fresh = await Admin.findById(admin._id)
  return { item: await toPlainAdmin(fresh), message: 'Admin created successfully' }
}

export const updateAdmin = async (id, body, actor = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('Invalid admin id'), { statusCode: 400 })
  }

  const admin = await Admin.findById(id)
  if (!admin) {
    throw Object.assign(new Error('Admin not found'), { statusCode: 404 })
  }

  const payload = buildAdminPayload(body)
  delete payload.email
  delete payload.companyId
  delete payload.companyIds

  if (body.companyId) {
    const exists = await Company.exists({ _id: body.companyId })
    if (!exists) {
      throw Object.assign(new Error('Selected company not found'), { statusCode: 404 })
    }
    admin.companyId = body.companyId
  }

  if (Array.isArray(body.companyIds)) {
    const normalized = normalizeCompanyIds(body.companyIds)
    admin.companyIds = normalized
    if (!admin.companyId && normalized[0]) {
      admin.companyId = normalized[0]
    }
  }

  Object.assign(admin, payload)
  await admin.save()
  await User.updateOne(
    { _id: admin.userId },
    {
      $set: {
        name: admin.name,
        email: admin.email,
        status: admin.status,
        phone: admin.phone || '',
        secondaryPhone: admin.secondaryPhone || '',
        address: admin.address || '',
        aadhaarNumber: admin.aadhaarNumber || '',
        panNumber: admin.panNumber || '',
        employeeCode: admin.employeeCode || '',
        designation: admin.designation || '',
        department: admin.department || '',
        gender: admin.gender || '',
        dateOfBirth: admin.dateOfBirth || null,
        joiningDate: admin.joiningDate || null,
        emergencyContactName: admin.emergencyContactName || '',
        emergencyContactPhone: admin.emergencyContactPhone || '',
        notes: admin.notes || '',
        companyId: admin.companyId || null,
        companyIds: admin.companyIds || []
      }
    }
  )

  await addActivityLog(admin._id, {
    action: 'ADMIN_UPDATED',
    description: `Admin ${admin.name} was updated.`,
    actorName: actor.actorName || 'Super Admin'
  })

  await syncAdminToTenants(admin)

  return { item: await toPlainAdmin(admin), message: 'Admin updated successfully' }
}

export const deleteAdmin = async (id, actor = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('Invalid admin id'), { statusCode: 400 })
  }

  const admin = await Admin.findByIdAndDelete(id)
  if (!admin) {
    throw Object.assign(new Error('Admin not found'), { statusCode: 404 })
  }

  if (admin.userId) {
    await User.deleteOne({ _id: admin.userId })
    await RefreshToken.deleteMany({ userId: admin.userId })
  }

  await removeAdminFromTenants(admin)

  return {
    item: await toPlainAdmin(admin),
    message: 'Admin deleted successfully',
    deletedBy: actor.actorName || 'Super Admin'
  }
}

export const updateAdminStatus = async (id, status, actor = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('Invalid admin id'), { statusCode: 400 })
  }

  const admin = await Admin.findById(id)
  if (!admin) {
    throw Object.assign(new Error('Admin not found'), { statusCode: 404 })
  }

  admin.status = String(status || admin.status).toLowerCase()
  await admin.save()
  if (admin.userId) {
    await User.updateOne({ _id: admin.userId }, { $set: { status: admin.status } })
  }

  await addActivityLog(admin._id, {
    action: 'ADMIN_STATUS_UPDATED',
    description: `Admin status changed to ${admin.status}.`,
    actorName: actor.actorName || 'Super Admin'
  })

  await syncAdminToTenants(admin)

  return { item: await toPlainAdmin(admin), message: 'Admin status updated' }
}

export const resetAdminPassword = async (id, password, actor = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('Invalid admin id'), { statusCode: 400 })
  }

  const nextPassword = String(password || '')
  if (nextPassword.length < 6) {
    throw Object.assign(new Error('Password must be at least 6 characters'), { statusCode: 400 })
  }

  const admin = await Admin.findById(id)
  if (!admin) {
    throw Object.assign(new Error('Admin not found'), { statusCode: 404 })
  }

  const user = await User.findById(admin.userId)
  if (!user) {
    throw Object.assign(new Error('Linked user not found'), { statusCode: 404 })
  }

  user.passwordHash = await bcrypt.hash(nextPassword, 10)
  user.tokenVersion = Number(user.tokenVersion || 1) + 1
  await user.save()
  await RefreshToken.deleteMany({ userId: user._id })

  await addActivityLog(admin._id, {
    action: 'ADMIN_PASSWORD_RESET',
    description: `Password reset for ${admin.name}.`,
    actorName: actor.actorName || 'Super Admin'
  })

  await syncAdminToTenants(admin)

  return { item: await toPlainAdmin(admin), message: 'Password reset successfully' }
}

export const assignCompanies = async (id, companyIds = [], actor = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('Invalid admin id'), { statusCode: 400 })
  }

  const admin = await Admin.findById(id)
  if (!admin) {
    throw Object.assign(new Error('Admin not found'), { statusCode: 404 })
  }

  const normalized = normalizeCompanyIds(companyIds)
  if (normalized.length === 0) {
    throw Object.assign(new Error('Select at least one company'), { statusCode: 400 })
  }

  const companyCount = await Company.countDocuments({ _id: { $in: normalized } })
  if (companyCount !== normalized.length) {
    throw Object.assign(new Error('One or more selected companies were not found'), { statusCode: 404 })
  }

  admin.companyIds = normalized
  admin.companyId = normalized[0]
  await admin.save()

  if (admin.userId) {
    await User.updateOne(
      { _id: admin.userId },
      {
        $set: {
          companyId: admin.companyId,
          companyIds: admin.companyIds
        }
      }
    )
  }

  await addActivityLog(admin._id, {
    action: 'ADMIN_COMPANIES_ASSIGNED',
    description: `Assigned ${normalized.length} companies to ${admin.name}.`,
    actorName: actor.actorName || 'Super Admin'
  })

  await syncAdminToTenants(admin)

  return { item: await toPlainAdmin(admin), message: 'Companies assigned successfully' }
}

export const fetchRoles = async () => {
  const items = await AdminRole.find().sort({ createdAt: -1 }).lean()
  return { items }
}

export const createRole = async (body = {}) => {
  const name = String(body.name || '').trim()
  if (!name) {
    throw Object.assign(new Error('Role name is required'), { statusCode: 400 })
  }

  const existing = await AdminRole.findOne({ name })
  if (existing) {
    throw Object.assign(new Error('Role already exists'), { statusCode: 409 })
  }

  const role = await AdminRole.create({
    name,
    permissions: Array.isArray(body.permissions) ? body.permissions : []
  })

  return { item: role.toObject(), message: 'Role created successfully' }
}

export const updateRolePermissions = async (id, permissions = []) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('Invalid role id'), { statusCode: 400 })
  }

  const role = await AdminRole.findById(id)
  if (!role) {
    throw Object.assign(new Error('Role not found'), { statusCode: 404 })
  }

  role.permissions = Array.isArray(permissions) ? permissions : []
  await role.save()
  return { item: role.toObject(), message: 'Permissions updated successfully' }
}

export const assignRoleToAdmin = async (id, roleName, actor = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('Invalid admin id'), { statusCode: 400 })
  }

  const admin = await Admin.findById(id)
  if (!admin) {
    throw Object.assign(new Error('Admin not found'), { statusCode: 404 })
  }

  const role = String(roleName || '').trim()
  if (!role) {
    throw Object.assign(new Error('Role is required'), { statusCode: 400 })
  }

  admin.role = role
  await admin.save()

  if (admin.userId) {
    await User.updateOne({ _id: admin.userId }, { $set: { role: 'admin' } })
  }

  await addActivityLog(admin._id, {
    action: 'ADMIN_ROLE_ASSIGNED',
    description: `Role ${role} assigned to ${admin.name}.`,
    actorName: actor.actorName || 'Super Admin'
  })

  await syncAdminToTenants(admin)
  return { item: await toPlainAdmin(admin), message: 'Role assigned successfully' }
}

export const getAdminActivityLogs = async () => {
  const admins = await Admin.find().lean()
  const items = admins.flatMap((admin) =>
    (admin.activityLogs || []).map((log) => ({
      _id: String(log._id || `${admin._id}-${log.dateTime}`),
      admin: {
        _id: String(admin.userId || admin._id),
        name: admin.name,
        email: admin.email
      },
      module: log.module || 'Admin Management',
      action: log.action || '',
      description: log.description || '',
      dateTime: log.dateTime || new Date().toISOString()
    }))
  )

  return { items: items.sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime)) }
}
