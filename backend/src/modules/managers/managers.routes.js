import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import {
  assignManagerEmployeesHandler,
  createManagerHandler,
  deleteManagerHandler,
  getManagerByIdHandler,
  listManagersHandler,
  updateManagerHandler,
  updateManagerStatusHandler
} from './managers.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['admin', 'hr']))
router.use(tenantRequired)

router.get('/', listManagersHandler)
router.post('/', createManagerHandler)
router.get('/:id', getManagerByIdHandler)
router.put('/:id', updateManagerHandler)
router.patch('/:id/status', updateManagerStatusHandler)
router.patch('/:id/assign-employees', assignManagerEmployeesHandler)
router.delete('/:id', deleteManagerHandler)

export default router
