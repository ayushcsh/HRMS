import {
  createHRProfile,
  deleteHRProfile,
  listHRProfiles,
  updateHRProfile,
  updateHRStatus
} from './companyAdmin.service.js'

const getTenantContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

export const getCompanyContextHandler = async (req, res, next) => {
  try {
    const company = req.company || {}
    const tenantDbName = req.tenantDb?.databaseName || company.tenantDatabaseName || ''

    res.json({
      data: {
        company: {
          id: company._id ? String(company._id) : '',
          companyName: company.companyName || '',
          companyCode: company.companyCode || '',
          tenantDatabaseName: tenantDbName,
          tenantStatus: company.tenantStatus || '',
          status: company.status || '',
          plan: company.plan || '',
          logoUrl: company.branding?.logoUrl || ''
        }
      }
    })
  } catch (error) {
    next(error)
  }
}

export const listHRProfilesHandler = async (req, res, next) => {
  try {
    res.json(await listHRProfiles(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const createHRProfileHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createHRProfile(getTenantContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const updateHRProfileHandler = async (req, res, next) => {
  try {
    res.json(await updateHRProfile(getTenantContext(req), req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const deleteHRProfileHandler = async (req, res, next) => {
  try {
    res.json(await deleteHRProfile(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}

export const updateHRStatusHandler = async (req, res, next) => {
  try {
    res.json(await updateHRStatus(getTenantContext(req), req.params.id, req.body?.status))
  } catch (error) {
    next(error)
  }
}
