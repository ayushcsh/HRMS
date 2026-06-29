import {
  assignManagerEmployees,
  createManager,
  deleteManager,
  getManagerById,
  listManagers,
  updateManager,
  updateManagerStatus
} from './managers.service.js'

const getTenantContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

export const listManagersHandler = async (req, res, next) => {
  try {
    res.json(await listManagers(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getManagerByIdHandler = async (req, res, next) => {
  try {
    res.json(await getManagerById(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}

export const createManagerHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createManager(getTenantContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const updateManagerHandler = async (req, res, next) => {
  try {
    res.json(await updateManager(getTenantContext(req), req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const updateManagerStatusHandler = async (req, res, next) => {
  try {
    res.json(await updateManagerStatus(getTenantContext(req), req.params.id, req.body?.status))
  } catch (error) {
    next(error)
  }
}

export const assignManagerEmployeesHandler = async (req, res, next) => {
  try {
    res.json(await assignManagerEmployees(getTenantContext(req), req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const deleteManagerHandler = async (req, res, next) => {
  try {
    res.json(await deleteManager(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}
