import { getToken } from '../utils/auth'

const API_ROOT = (import.meta.env.VITE_API_URL || 'http://localhost:5001').replace(/\/$/, '')
const BASE_URL = API_ROOT.endsWith('/api') ? API_ROOT : API_ROOT

const request = async (path, { method = 'GET', body, params } = {}) => {
  const url = new URL(`${BASE_URL}${path}`)

  if (params && typeof params === 'object') {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).length > 0) {
        url.searchParams.set(key, value)
      }
    })
  }

  const headers = {
    'Content-Type': 'application/json'
  }
  const token = getToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(url.toString(), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  })

  let data = null
  try {
    data = await response.json()
  } catch (_error) {
    data = null
  }

  if (!response.ok) {
    const error = new Error(data?.message || `Request failed with status ${response.status}`)
    error.response = { status: response.status, data }
    throw error
  }

  return data
}

export const fetchCompanies = async (params) => request('/super-admin/companies', { params })
export const createCompany = async (payload) => request('/super-admin/companies', { method: 'POST', body: payload })
export const getCompanyById = async (id) => request(`/super-admin/companies/${id}`)
export const updateCompany = async (id, payload) => request(`/super-admin/companies/${id}`, { method: 'PUT', body: payload })
export const deleteCompany = async (id) => request(`/super-admin/companies/${id}`, { method: 'DELETE' })
export const updateCompanyStatus = async (id, status, reason = '') => request(`/super-admin/companies/${id}/status`, { method: 'PATCH', body: { status, reason } })
export const updateBranding = async (id, payload) => request(`/super-admin/companies/${id}/branding`, { method: 'PUT', body: payload })
export const updateDomain = async (id, payload) => request(`/super-admin/companies/${id}/domain`, { method: 'PUT', body: payload })
export const addBranch = async (id, payload) => request(`/super-admin/companies/${id}/branches`, { method: 'POST', body: payload })
export const updateBranch = async (companyId, branchId, payload) => request(`/super-admin/companies/${companyId}/branches/${branchId}`, { method: 'PUT', body: payload })
export const deleteBranch = async (companyId, branchId) => request(`/super-admin/companies/${companyId}/branches/${branchId}`, { method: 'DELETE' })
export const fetchCompanyActivityLogs = async (id) => request(`/super-admin/companies/${id}/activity-logs`)
