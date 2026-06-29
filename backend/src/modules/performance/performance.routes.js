import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import {
  archivePerformanceReviewHandler,
  createPerformanceReviewHandler,
  deletePerformanceReviewHandler,
  listPerformanceReviewsHandler,
  updatePerformanceReviewHandler
} from './performance.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['admin', 'hr']))
router.use(tenantRequired)

router.get('/', listPerformanceReviewsHandler)
router.post('/', createPerformanceReviewHandler)
router.put('/:id', updatePerformanceReviewHandler)
router.delete('/:id', deletePerformanceReviewHandler)
router.patch('/:id/archive', archivePerformanceReviewHandler)

export default router
