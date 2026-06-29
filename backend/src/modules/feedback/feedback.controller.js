import {
  createFeedback,
  deleteFeedback,
  listFeedback,
  updateFeedback,
  updateFeedbackStatus
} from './feedback.service.js'

const getTenantContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

export const listFeedbackHandler = async (req, res, next) => {
  try {
    res.json(await listFeedback(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const createFeedbackHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createFeedback(getTenantContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const updateFeedbackHandler = async (req, res, next) => {
  try {
    res.json(await updateFeedback(getTenantContext(req), req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const updateFeedbackStatusHandler = async (req, res, next) => {
  try {
    res.json(await updateFeedbackStatus(getTenantContext(req), req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const deleteFeedbackHandler = async (req, res, next) => {
  try {
    res.json(await deleteFeedback(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}
