import {
  createDepartment,
  deleteDepartment,
  getDepartmentById,
  listDepartmentEmployees,
  listDepartments,
  listDepartmentOptions,
  updateDepartment,
  updateDepartmentStatus
} from './departments.service.js'

const getTenantContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

export const listDepartmentsHandler = async (req, res, next) => {
  try {
    res.json(await listDepartments(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const listDepartmentOptionsHandler = async (req, res, next) => {
  try {
    res.json(await listDepartmentOptions(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getDepartmentByIdHandler = async (req, res, next) => {
  try {
    res.json(await getDepartmentById(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}

export const listDepartmentEmployeesHandler = async (req, res, next) => {
  try {
    res.json(await listDepartmentEmployees(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}

export const createDepartmentHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createDepartment(getTenantContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const updateDepartmentHandler = async (req, res, next) => {
  try {
    res.json(await updateDepartment(getTenantContext(req), req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const updateDepartmentStatusHandler = async (req, res, next) => {
  try {
    res.json(await updateDepartmentStatus(getTenantContext(req), req.params.id, req.body?.status))
  } catch (error) {
    next(error)
  }
}

export const deleteDepartmentHandler = async (req, res, next) => {
  try {
    res.json(await deleteDepartment(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}
