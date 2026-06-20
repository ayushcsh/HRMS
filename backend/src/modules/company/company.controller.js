import {
  addBranch,
  createCompany,
  deleteBranch,
  deleteCompany,
  getCompanyActivityLogs,
  getCompanyById,
  listCompanies,
  updateDomain,
  updateBranding,
  updateBranch,
  updateCompany,
  updateCompanyStatus
} from './company.service.js'

const getActor = (req) => ({
  userId: req.user?.id,
  actorName: req.user?.name || 'Super Admin'
})

export const listCompaniesHandler = async (req, res, next) => {
  try {
    const payload = await listCompanies(req.query)
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const getCompanyByIdHandler = async (req, res, next) => {
  try {
    const payload = await getCompanyById(req.params.id)
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const createCompanyHandler = async (req, res, next) => {
  try {
    const payload = await createCompany(req.body, getActor(req))
    res.status(201).json(payload)
  } catch (error) {
    next(error)
  }
}

export const updateCompanyHandler = async (req, res, next) => {
  try {
    const payload = await updateCompany(req.params.id, req.body, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const deleteCompanyHandler = async (req, res, next) => {
  try {
    const payload = await deleteCompany(req.params.id, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const updateCompanyStatusHandler = async (req, res, next) => {
  try {
    const payload = await updateCompanyStatus(req.params.id, req.body?.status, req.body?.reason, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const addBranchHandler = async (req, res, next) => {
  try {
    const payload = await addBranch(req.params.id, req.body, getActor(req))
    res.status(201).json(payload)
  } catch (error) {
    next(error)
  }
}

export const updateBranchHandler = async (req, res, next) => {
  try {
    const payload = await updateBranch(req.params.id, req.params.branchId, req.body, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const deleteBranchHandler = async (req, res, next) => {
  try {
    const payload = await deleteBranch(req.params.id, req.params.branchId, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const updateBrandingHandler = async (req, res, next) => {
  try {
    const payload = await updateBranding(req.params.id, req.body, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const updateDomainHandler = async (req, res, next) => {
  try {
    const payload = await updateDomain(req.params.id, req.body, getActor(req))
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export const getCompanyActivityLogsHandler = async (req, res, next) => {
  try {
    const payload = await getCompanyActivityLogs(req.params.id)
    res.json(payload)
  } catch (error) {
    next(error)
  }
}
