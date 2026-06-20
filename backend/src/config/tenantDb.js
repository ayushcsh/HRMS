import mongoose from 'mongoose'
import { Company } from '../models/company.model.js'

const TENANT_DB_PREFIX = 'tenant_'

const normalizeTenantDbName = (value = '') => {
  const normalized = String(value || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '')
  return normalized ? `${TENANT_DB_PREFIX}${normalized}` : ''
}

export const resolveTenantDbName = async (companyId) => {
  if (!mongoose.Types.ObjectId.isValid(companyId)) return ''

  const company = await Company.findById(companyId).lean()
  if (!company) return ''

  const fallback = normalizeTenantDbName(company.companyCode)
  const tenantDbName = String(company.tenantDatabaseName || '').trim() || fallback

  if (!company.tenantDatabaseName && tenantDbName) {
    await Company.updateOne({ _id: company._id }, { $set: { tenantDatabaseName: tenantDbName } })
  }

  return tenantDbName
}

export const getTenantConnectionForCompany = async (companyId) => {
  const tenantDbName = await resolveTenantDbName(companyId)
  if (!tenantDbName) {
    throw Object.assign(new Error('Tenant database not configured for selected company'), { statusCode: 404 })
  }
  return mongoose.connection.useDb(tenantDbName, { useCache: true })
}

