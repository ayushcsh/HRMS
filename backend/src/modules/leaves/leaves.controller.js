import {
  approveLeave,
  cancelLeave,
  createLeave,
  getLeaveBalance,
  getLeaveById,
  getLeavePolicy,
  listLeaves,
  rejectLeave,
  setLeavePolicy,
  updateLeave
} from './leaves.service.js'

const getTenantContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

export const listLeavesHandler = async (req, res, next) => {
  try {
    res.json(await listLeaves(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const createLeaveHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createLeave(getTenantContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const getLeaveByIdHandler = async (req, res, next) => {
  try {
    res.json(await getLeaveById(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}

export const updateLeaveHandler = async (req, res, next) => {
  try {
    res.json(await updateLeave(getTenantContext(req), req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const cancelLeaveHandler = async (req, res, next) => {
  try {
    res.json(await cancelLeave(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}

export const approveLeaveHandler = async (req, res, next) => {
  try {
    res.json(await approveLeave(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}

export const rejectLeaveHandler = async (req, res, next) => {
  try {
    res.json(await rejectLeave(getTenantContext(req), req.params.id, req.body?.rejectionReason))
  } catch (error) {
    next(error)
  }
}

export const getLeaveBalanceHandler = async (req, res, next) => {
  try {
    res.json(await getLeaveBalance(getTenantContext(req), req.params.employeeId))
  } catch (error) {
    next(error)
  }
}

export const getLeavePolicyHandler = async (req, res, next) => {
  try {
    res.json(await getLeavePolicy(getTenantContext(req)))
  } catch (error) {
    next(error)
  }
}

export const setLeavePolicyHandler = async (req, res, next) => {
  try {
    res.json(await setLeavePolicy(getTenantContext(req), req.body))
  } catch (error) {
    next(error)
  }
}
