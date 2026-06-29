import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import {
  approveLeaveHandler,
  cancelLeaveHandler,
  createLeaveHandler,
  getLeaveBalanceHandler,
  getLeaveByIdHandler,
  getLeavePolicyHandler,
  listLeavesHandler,
  rejectLeaveHandler,
  setLeavePolicyHandler,
  updateLeaveHandler
} from './leaves.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['admin', 'hr', 'manager', 'employee']))
router.use(tenantRequired)

router.get('/my', (req, _res, next) => {
  req.query.mine = 'true'
  next()
}, listLeavesHandler)
router.post('/apply', createLeaveHandler)
router.get('/pending', (req, _res, next) => {
  req.query.status = 'pending'
  next()
}, listLeavesHandler)
router.get('/balance', getLeaveBalanceHandler)
router.get('/', listLeavesHandler)
router.post('/', createLeaveHandler)
router.get('/balance/:employeeId', getLeaveBalanceHandler)
router.get('/policy', getLeavePolicyHandler)
router.post('/policy', setLeavePolicyHandler)
router.put('/policy', setLeavePolicyHandler)
router.get('/:id', getLeaveByIdHandler)
router.put('/:id', updateLeaveHandler)
router.delete('/:id', cancelLeaveHandler)
router.patch('/:id/approve', approveLeaveHandler)
router.patch('/:id/reject', rejectLeaveHandler)
router.put('/:id/approve', approveLeaveHandler)
router.put('/:id/reject', rejectLeaveHandler)

export default router
