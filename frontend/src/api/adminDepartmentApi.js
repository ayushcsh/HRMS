import api from './axios'

const normalizeText = (value = '') => String(value || '').trim()
const normalizeStatus = (value = 'active') => {
  const status = String(value || 'active').trim().toLowerCase()
  return ['active', 'inactive', 'suspended'].includes(status) ? status : 'active'
}

const buildCode = (name = '', code = '') => {
  const provided = normalizeText(code).toUpperCase().replace(/\s+/g, '_').replace(/[^A-Z0-9_-]/g, '')
  if (provided) return provided
  return normalizeText(name).toUpperCase().replace(/\s+/g, '_').replace(/[^A-Z0-9_-]/g, '')
}

const normalizeDepartment = (item = {}) => {
  const id = String(item.id || item._id || `dep-${Date.now()}`)
  const name = normalizeText(item.name || item.department || item.title)
  return {
    ...item,
    id,
    _id: id,
    name,
    code: buildCode(name, item.code),
    description: normalizeText(item.description),
    managerId: normalizeText(item.managerId || item.departmentHead),
    managerName: normalizeText(item.managerName || item.departmentHeadName),
    departmentHead: normalizeText(item.departmentHead || item.managerId),
    departmentHeadName: normalizeText(item.departmentHeadName || item.managerName),
    parentDepartmentId: normalizeText(item.parentDepartmentId),
    sortOrder: Number(item.sortOrder || 0),
    status: normalizeStatus(item.status),
    employeeCount: Number(item.employeeCount || 0),
    createdAt: item.createdAt || new Date().toISOString(),
    updatedAt: item.updatedAt || item.createdAt || new Date().toISOString()
  }
}

const withLegacyData = (res) => {
  const data = res?.data || res?.item || null
  return { ...res, data }
}

const withLegacyList = (res) => {
  const list = (res?.data || res?.items || []).map(normalizeDepartment)
  return { ...res, data: list }
}

export const getDepartments = async (params) => {
  const response = await api.get('/admin/departments', { params })
  return withLegacyList(response.data)
}

export const createDepartment = async (payload) => {
  const response = await api.post('/admin/departments', payload)
  const result = withLegacyData(response.data)
  const savedItem = normalizeDepartment(result.data)
  return { ...result, data: savedItem, item: savedItem }
}

export const updateDepartment = async (id, payload) => {
  const response = await api.put(`/admin/departments/${id}`, payload)
  const result = withLegacyData(response.data)
  const savedItem = normalizeDepartment(result.data)
  return { ...result, data: savedItem, item: savedItem }
}

export const deleteDepartment = async (id) => {
  const response = await api.delete(`/admin/departments/${id}`)
  return response.data
}

export const getDepartmentEmployees = (id) => api.get(`/admin/departments/${id}/employees`).then((r) => withLegacyData(r.data))
export const getManagers = (params) => api.get('/admin/managers', { params }).then((r) => withLegacyList(r.data))
export const getEmployees = (params) => api.get('/admin/employees', { params }).then((r) => withLegacyList(r.data))
