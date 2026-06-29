import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import {
  createFeedbackHandler,
  deleteFeedbackHandler,
  listFeedbackHandler,
  updateFeedbackHandler,
  updateFeedbackStatusHandler
} from './feedback.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['admin', 'hr', 'manager', 'employee']))
router.use(tenantRequired)

router.get('/', listFeedbackHandler)
router.post('/', createFeedbackHandler)
router.put('/:id', updateFeedbackHandler)
router.patch('/:id/status', updateFeedbackStatusHandler)
router.delete('/:id', deleteFeedbackHandler)

export default router
