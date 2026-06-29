import api from './axios'

export const getFeatureFlags = (companyId = '') =>
  api.get('/super-admin/feature-management', { params: companyId ? { companyId } : {} }).then((res) => res.data)

export const updateFeatureFlags = (value, companyId = '') =>
  api.put('/super-admin/feature-management', companyId ? { value, companyId } : { value }).then((res) => res.data)

export const getRoleModuleAccess = (companyId = '', role = '') =>
  api.get('/super-admin/feature-management/role-module-access', { params: { companyId, role } }).then((res) => res.data)

export const updateRoleModuleAccess = (companyId = '', role = '', value = {}) =>
  api.put('/super-admin/feature-management/role-module-access', { companyId, role, value }).then((res) => res.data)

export const getUsageLimits = (companyId = '') =>
  api.get('/super-admin/feature-management/usage-limits', { params: { companyId } }).then((res) => res.data)

export const updateUsageLimits = (companyId = '', value = {}) =>
  api.put('/super-admin/feature-management/usage-limits', { companyId, value }).then((res) => res.data)
