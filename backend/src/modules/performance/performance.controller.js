import {
  archivePerformanceReview,
  createPerformanceReview,
  deletePerformanceReview,
  listPerformanceReviews,
  updatePerformanceReview
} from './performance.service.js'

const getTenantContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

export const listPerformanceReviewsHandler = async (req, res, next) => {
  try {
    res.json(await listPerformanceReviews(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const createPerformanceReviewHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createPerformanceReview(getTenantContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const updatePerformanceReviewHandler = async (req, res, next) => {
  try {
    res.json(await updatePerformanceReview(getTenantContext(req), req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const deletePerformanceReviewHandler = async (req, res, next) => {
  try {
    res.json(await deletePerformanceReview(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}

export const archivePerformanceReviewHandler = async (req, res, next) => {
  try {
    res.json(await archivePerformanceReview(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}
