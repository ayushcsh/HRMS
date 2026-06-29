import mongoose from 'mongoose'
import { Company } from '../models/company.model.js'
import { User } from '../models/user.model.js'
import { getTenantConnectionForCompany } from '../config/tenantDb.js'

const normalizeObjectIdList = (values = []) => {
  const list = Array.isArray(values) ? values : values ? [values] : []
  return [...new Set(list.map((value) => String(value || '').trim()).filter(Boolean))]
    .filter((value) => mongoose.Types.ObjectId.isValid(value))
}

const getRequestedCompanyId = (req) => {
  const value = req.headers['x-company-id'] || req.query?.companyId || req.body?.companyId
  return String(value || '').trim()
}

export const tenantRequired = async (req, res, next) => {
  try {
    const authUserId = req.user?.id
    if (!authUserId || !mongoose.Types.ObjectId.isValid(authUserId)) {
      return res.status(401).json({ message: 'Authentication required' })
    }

    const user = await User.findById(authUserId).lean()
    if (!user) {
      return res.status(401).json({ message: 'Invalid session' })
    }

    const assignedCompanyIds = normalizeObjectIdList([
      user.companyId,
      ...(Array.isArray(user.companyIds) ? user.companyIds : [])
    ])

    if (assignedCompanyIds.length === 0) {
      return res.status(403).json({ message: 'No company is assigned to this account' })
    }

    const requestedCompanyId = getRequestedCompanyId(req)
    if (requestedCompanyId && !assignedCompanyIds.includes(requestedCompanyId)) {
      return res.status(403).json({ message: 'You do not have access to the selected company' })
    }

    const companyId = requestedCompanyId || assignedCompanyIds[0]
    const company = await Company.findById(companyId).lean()
    if (!company) {
      return res.status(404).json({ message: 'Assigned company not found' })
    }

    if (company.status === 'suspended' || company.tenantStatus === 'suspended') {
      return res.status(403).json({ message: 'Company tenant access is suspended' })
    }

    const tenantConnection = await getTenantConnectionForCompany(company._id)

    req.authUser = {
      ...user,
      id: String(user._id)
    }
    req.company = company
    req.companyId = String(company._id)
    req.tenantConnection = tenantConnection
    req.tenantDb = tenantConnection.db
    next()
  } catch (error) {
    next(error)
  }
}
