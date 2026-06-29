import mongoose from 'mongoose'
import { getFeatureFlags } from '../feature-management/featureManagement.service.js'

const DEPARTMENT_COLLECTION = 'departments'
const RELATED_COLLECTIONS = ['employees', 'employee_profiles', 'managers', 'manager_profiles', 'hrUsers', 'hrs', 'hr_profiles']
const VALID_STATUSES = new Set(['active', 'inactive', 'suspended'])
const ensuredTenantIndexes = new Set()

const createError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode })

const normalizeText = (value = '') => String(value || '').trim()

const normalizeStatus = (value = 'active') => {
  const status = String(value || 'active').trim().toLowerCase()
  return VALID_STATUSES.has(status) ? status : 'active'
}

const toObjectId = (value) => {
  const id = normalizeText(value)
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null
}

const toPlainDepartment = (doc, employeeCount = 0) => {
  if (!doc) return null
  const item = typeof doc.toObject === 'function' ? doc.toObject() : doc
  return {
    ...item,
    id: String(item._id),
    _id: String(item._id),
    employeeCount: Number.isFinite(Number(employeeCount)) ? Number(employeeCount) : Number(item.employeeCount || 0)
  }
}

const toSearchRegex = (search = '') => new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')

const normalizeCode = (value = '') => String(value || '').trim().toUpperCase().replace(/\s+/g, '_').replace(/[^A-Z0-9_-]/g, '')

const buildDepartmentCode = (name = '', code = '') => {
  const provided = normalizeCode(code)
  if (provided) return provided
  const fallback = normalizeCode(String(name || '').replace(/[^a-z0-9]+/gi, '_'))
  return fallback || ''
}

const ensureIndexes = async (tenantDb) => {
  const key = `${tenantDb.databaseName}.${DEPARTMENT_COLLECTION}`
  if (ensuredTenantIndexes.has(key)) return

  const collection = tenantDb.collection(DEPARTMENT_COLLECTION)
  await Promise.all([
    collection.createIndex({ name: 1 }),
    collection.createIndex({ code: 1 }),
    collection.createIndex({ parentDepartmentId: 1 }),
    collection.createIndex({ status: 1 }),
    collection.createIndex({ createdAt: -1 })
  ])
  ensuredTenantIndexes.add(key)
}

const getDepartmentCollection = async (tenantDb) => {
  await ensureIndexes(tenantDb)
  return tenantDb.collection(DEPARTMENT_COLLECTION)
}

const buildDepartmentPayload = (body = {}, existing = null) => {
  const name = normalizeText(body.name || existing?.name)
  const code = buildDepartmentCode(name, body.code ?? existing?.code)
  const managerId = normalizeText(body.managerId ?? body.departmentHead ?? existing?.managerId ?? existing?.departmentHead)
  const managerName = normalizeText(body.managerName ?? body.departmentHeadName ?? existing?.managerName)

  return {
    name,
    code,
    description: normalizeText(body.description ?? existing?.description),
    managerName,
    managerId,
    departmentHead: managerId,
    departmentHeadName: managerName,
    status: normalizeStatus(body.status ?? existing?.status),
    parentDepartmentId: normalizeText(body.parentDepartmentId ?? existing?.parentDepartmentId),
    sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : Number(existing?.sortOrder || 0)
  }
}

const assertDepartmentManagementEnabled = async (companyId) => {
  const flags = await getFeatureFlags(companyId)
  const enabled = Boolean(flags?.data?.value?.department_management)
  if (!enabled) {
    throw createError('Department management is disabled for this company', 403)
  }
}

const normalizeAlias = (value = '') => String(value || '').trim().toLowerCase()

const buildDepartmentAliasSet = (department = {}) => {
  const aliases = new Set()
  const values = [
    department._id,
    department.id,
    department.code,
    department.name,
    department.title,
    department.department,
    department.departmentName
  ]

  values.map(normalizeAlias).filter(Boolean).forEach((value) => aliases.add(value))
  return aliases
}

const buildDepartmentAliasIndex = (departments = []) => {
  const index = new Map()
  for (const department of departments) {
    const aliases = buildDepartmentAliasSet(department)
    for (const alias of aliases) {
      const existing = index.get(alias) || new Set()
      existing.add(String(department._id || department.id))
      index.set(alias, existing)
    }
  }
  return index
}

const loadRelatedPeople = async (tenantDb) => {
  const collections = RELATED_COLLECTIONS.map(async (name) => {
    try {
      return await tenantDb.collection(name).find({}, {
        projection: {
          department: 1,
          departmentId: 1,
          departmentName: 1,
          departmentTitle: 1,
          departmentCode: 1
        }
      }).toArray()
    } catch (_error) {
      return []
    }
  })

  const results = await Promise.all(collections)
  return results.flat()
}

const countEmployeesByDepartment = async (tenantDb, departments = []) => {
  if (departments.length === 0) return new Map()

  const people = await loadRelatedPeople(tenantDb)
  const aliasIndex = buildDepartmentAliasIndex(departments)
  const counts = new Map(departments.map((department) => [String(department._id), 0]))

  for (const person of people) {
    const lookupValue = normalizeAlias(
      person.departmentId ||
      person.department ||
      person.departmentName ||
      person.departmentTitle ||
      person.departmentCode
    )
    if (!lookupValue) continue

    const matches = aliasIndex.get(lookupValue)
    if (!matches || matches.size === 0) continue

    for (const departmentId of matches) {
      counts.set(String(departmentId), (counts.get(String(departmentId)) || 0) + 1)
    }
  }

  return counts
}

const refreshDepartmentAssignments = async (tenantDb, { previousDepartment = null, nextDepartment = null, deleted = false } = {}) => {
  const previousAliases = previousDepartment ? [...buildDepartmentAliasSet(previousDepartment)] : []
  if (previousAliases.length === 0) return

  const matchedAliases = previousAliases
  const nextPayload = nextDepartment
    ? {
        departmentId: nextDepartment.id || nextDepartment._id || '',
        department: nextDepartment.name || '',
        departmentName: nextDepartment.name || '',
        departmentCode: nextDepartment.code || '',
        departmentTitle: nextDepartment.name || ''
      }
    : {
        departmentId: '',
        department: deleted ? '' : 'Unassigned',
        departmentName: deleted ? '' : 'Unassigned',
        departmentCode: '',
        departmentTitle: deleted ? '' : 'Unassigned'
      }

  const orClauses = matchedAliases.flatMap((alias) => ([
    { departmentId: alias },
    { department: alias },
    { departmentName: alias },
    { departmentTitle: alias },
    { departmentCode: alias }
  ]))

  await Promise.all(RELATED_COLLECTIONS.map(async (name) => {
    try {
      await tenantDb.collection(name).updateMany(
        { $or: orClauses },
        { $set: nextPayload }
      )
    } catch (_error) {
      // ignore collections that are absent in a tenant database
    }
  }))
}

const applyDepartmentSearch = (query = {}) => {
  const search = normalizeText(query.search)
  if (!search) return {}

  const regex = toSearchRegex(search)
  return {
    $or: [
      { name: regex },
      { code: regex },
      { description: regex },
      { managerName: regex }
    ]
  }
}

const getDepartmentEmployees = async (tenantDb, department = {}) => {
  const aliases = [...buildDepartmentAliasSet(department)]
  if (aliases.length === 0) return []

  try {
    return await tenantDb.collection('employees').find({
      $or: aliases.flatMap((alias) => ([
        { departmentId: alias },
        { department: alias },
        { departmentName: alias },
        { departmentCode: alias }
      ]))
    }).sort({ name: 1, employeeId: 1 }).toArray()
  } catch (_error) {
    return []
  }
}

const assignEmployeesToDepartment = async (tenantDb, department = {}, employeeIds = []) => {
  const ids = [...new Set((employeeIds || []).map((item) => normalizeText(item)).filter(Boolean))]
  const departmentId = String(department._id || department.id || '')

  const collection = tenantDb.collection('employees')
  await collection.updateMany(
    { departmentId },
    {
      $set: {
        departmentId: '',
        department: 'Unassigned',
        departmentName: 'Unassigned',
        departmentCode: '',
        departmentTitle: 'Unassigned',
        updatedAt: new Date()
      }
    }
  )

  if (ids.length === 0) return

  await collection.updateMany(
    {
      $or: [
        { employeeId: { $in: ids } },
        { employeeCode: { $in: ids } },
        { _id: { $in: ids.map((item) => toObjectId(item)).filter(Boolean) } }
      ]
    },
    {
      $set: {
        departmentId,
        department: department.name || '',
        departmentName: department.name || '',
        departmentCode: department.code || '',
        departmentTitle: department.name || '',
        updatedAt: new Date()
      }
    }
  )
}

const assertValidParentDepartment = async (collection, departmentId, parentDepartmentId) => {
  if (!parentDepartmentId) return
  const parentId = toObjectId(parentDepartmentId)
  if (!parentId) throw createError('Invalid parent department id', 400)
  if (departmentId && String(parentId) === String(departmentId)) {
    throw createError('A department cannot be its own parent', 400)
  }

  const parent = await collection.findOne({ _id: parentId })
  if (!parent) throw createError('Parent department not found', 404)

  let cursor = parent
  const seen = new Set([String(departmentId || '')])
  while (cursor?.parentDepartmentId) {
    if (seen.has(String(cursor.parentDepartmentId))) {
      throw createError('Department hierarchy cannot contain a cycle', 400)
    }
    seen.add(String(cursor._id))
    cursor = await collection.findOne({ _id: toObjectId(cursor.parentDepartmentId) })
  }
}

export const listDepartments = async ({ tenantDb, company }, query = {}) => {
  await assertDepartmentManagementEnabled(company?._id)
  const collection = await getDepartmentCollection(tenantDb)
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20))
  const status = String(query.status || 'all').trim().toLowerCase()
  const searchQuery = applyDepartmentSearch(query)
  const mongoQuery = { ...searchQuery }

  if (status && status !== 'all') {
    mongoQuery.status = status
  }

  const [departments, total] = await Promise.all([
    collection.find(mongoQuery).sort({ sortOrder: 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    collection.countDocuments(mongoQuery)
  ])

  const counts = await countEmployeesByDepartment(tenantDb, departments)

  return {
    items: departments.map((department) => toPlainDepartment(department, counts.get(String(department._id)) || 0)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  }
}

export const listDepartmentOptions = async ({ tenantDb, company }, query = {}) => {
  await assertDepartmentManagementEnabled(company?._id)
  const collection = await getDepartmentCollection(tenantDb)
  const status = String(query.status || 'active').trim().toLowerCase()
  const mongoQuery = {}

  if (status && status !== 'all') {
    mongoQuery.status = status
  }

  const departments = await collection.find(mongoQuery).sort({ sortOrder: 1, name: 1 }).toArray()
  return {
    items: departments.map((department) => ({
      id: String(department._id),
      _id: String(department._id),
      name: department.name || '',
      code: department.code || '',
      status: department.status || 'active'
    }))
  }
}

export const getDepartmentById = async ({ tenantDb, company }, id) => {
  await assertDepartmentManagementEnabled(company?._id)
  if (!toObjectId(id)) {
    throw createError('Invalid department id', 400)
  }

  const collection = await getDepartmentCollection(tenantDb)
  const department = await collection.findOne({ _id: toObjectId(id) })
  if (!department) {
    throw createError('Department not found', 404)
  }

  const counts = await countEmployeesByDepartment(tenantDb, [department])
  return { item: toPlainDepartment(department, counts.get(String(department._id)) || 0) }
}

export const listDepartmentEmployees = async ({ tenantDb, company }, id) => {
  await assertDepartmentManagementEnabled(company?._id)
  if (!toObjectId(id)) {
    throw createError('Invalid department id', 400)
  }

  const collection = await getDepartmentCollection(tenantDb)
  const department = await collection.findOne({ _id: toObjectId(id) })
  if (!department) {
    throw createError('Department not found', 404)
  }

  const employees = await getDepartmentEmployees(tenantDb, department)
  return {
    item: toPlainDepartment(department, employees.length),
    data: {
      department: toPlainDepartment(department, employees.length),
      employees: employees.map((employee) => ({
        ...employee,
        id: String(employee._id),
        _id: String(employee._id)
      }))
    }
  }
}

export const createDepartment = async ({ tenantDb, company }, body = {}) => {
  await assertDepartmentManagementEnabled(company?._id)
  const collection = await getDepartmentCollection(tenantDb)
  const payload = buildDepartmentPayload(body)

  if (!payload.name) {
    throw createError('Department name is required', 400)
  }

  if (!payload.code) {
    throw createError('Department code is required', 400)
  }
  await assertValidParentDepartment(collection, null, payload.parentDepartmentId)

  const existing = await collection.findOne({
    $or: [
      { name: payload.name },
      { code: payload.code }
    ]
  })
  if (existing) {
    throw createError('Department name or code already exists', 409)
  }

  const now = new Date()
  const result = await collection.insertOne({
    ...payload,
    employeeCount: 0,
    createdAt: now,
    updatedAt: now
  })

  const department = await collection.findOne({ _id: result.insertedId })
  return {
    item: toPlainDepartment(department, 0),
    message: 'Department created successfully'
  }
}

export const updateDepartment = async ({ tenantDb, company }, id, body = {}) => {
  await assertDepartmentManagementEnabled(company?._id)
  const collection = await getDepartmentCollection(tenantDb)
  const lookupId = toObjectId(id)
  if (!lookupId) {
    throw createError('Invalid department id', 400)
  }

  const existing = await collection.findOne({ _id: lookupId })
  if (!existing) {
    throw createError('Department not found', 404)
  }

  const payload = buildDepartmentPayload(body, existing)
  if (!payload.name) {
    throw createError('Department name is required', 400)
  }
  if (!payload.code) {
    throw createError('Department code is required', 400)
  }
  await assertValidParentDepartment(collection, existing._id, payload.parentDepartmentId)

  const duplicate = await collection.findOne({
    _id: { $ne: existing._id },
    $or: [
      { name: payload.name },
      { code: payload.code }
    ]
  })
  if (duplicate) {
    throw createError('Department name or code already exists', 409)
  }

  await collection.updateOne(
    { _id: existing._id },
    {
      $set: {
        ...payload,
        updatedAt: new Date()
      }
    }
  )

  const nextDepartment = await collection.findOne({ _id: existing._id })
  if (Array.isArray(body.employeeIds)) {
    await assignEmployeesToDepartment(tenantDb, nextDepartment, body.employeeIds)
  }
  if (nextDepartment && (
    normalizeAlias(existing.name) !== normalizeAlias(nextDepartment.name) ||
    normalizeAlias(existing.code) !== normalizeAlias(nextDepartment.code)
  )) {
    await refreshDepartmentAssignments(tenantDb, { previousDepartment: existing, nextDepartment })
  }

  const counts = await countEmployeesByDepartment(tenantDb, [nextDepartment])
  return {
    item: toPlainDepartment(nextDepartment, counts.get(String(nextDepartment._id)) || 0),
    message: 'Department updated successfully'
  }
}

export const updateDepartmentStatus = async ({ tenantDb, company }, id, status) => {
  await assertDepartmentManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) {
    throw createError('Invalid department id', 400)
  }

  const collection = await getDepartmentCollection(tenantDb)
  const department = await collection.findOne({ _id: lookupId })
  if (!department) {
    throw createError('Department not found', 404)
  }

  const nextStatus = normalizeStatus(status)
  await collection.updateOne(
    { _id: department._id },
    {
      $set: {
        status: nextStatus,
        updatedAt: new Date()
      }
    }
  )

  const fresh = await collection.findOne({ _id: department._id })
  const counts = await countEmployeesByDepartment(tenantDb, [fresh])
  return {
    item: toPlainDepartment(fresh, counts.get(String(fresh._id)) || 0),
    message: 'Department status updated successfully'
  }
}

export const deleteDepartment = async ({ tenantDb, company }, id) => {
  await assertDepartmentManagementEnabled(company?._id)
  const lookupId = toObjectId(id)
  if (!lookupId) {
    throw createError('Invalid department id', 400)
  }

  const collection = await getDepartmentCollection(tenantDb)
  const department = await collection.findOne({ _id: lookupId })
  if (!department) {
    throw createError('Department not found', 404)
  }

  await collection.deleteOne({ _id: department._id })
  await refreshDepartmentAssignments(tenantDb, { previousDepartment: department, deleted: true })

  return {
    item: toPlainDepartment(department, 0),
    message: 'Department deleted successfully'
  }
}
