import {
  createEmployee,
  deleteEmployee,
  getEmployeeById,
  listEmployees,
  updateEmployee,
  updateEmployeeStatus
} from './employees.service.js'

const getTenantContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

export const listEmployeesHandler = async (req, res, next) => {
  try {
    res.json(await listEmployees(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getEmployeeByIdHandler = async (req, res, next) => {
  try {
    res.json(await getEmployeeById(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}

export const createEmployeeHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createEmployee(getTenantContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const updateEmployeeHandler = async (req, res, next) => {
  try {
    res.json(await updateEmployee(getTenantContext(req), req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const updateEmployeeStatusHandler = async (req, res, next) => {
  try {
    res.json(await updateEmployeeStatus(getTenantContext(req), req.params.id, req.body?.status))
  } catch (error) {
    next(error)
  }
}

export const deleteEmployeeHandler = async (req, res, next) => {
  try {
    res.json(await deleteEmployee(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}
