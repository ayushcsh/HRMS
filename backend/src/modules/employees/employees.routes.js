import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import {
  createEmployeeHandler,
  deleteEmployeeHandler,
  getEmployeeByIdHandler,
  listEmployeesHandler,
  updateEmployeeHandler,
  updateEmployeeStatusHandler
} from './employees.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['admin', 'hr']))
router.use(tenantRequired)

router.get('/', listEmployeesHandler)
router.post('/', createEmployeeHandler)
router.get('/:id', getEmployeeByIdHandler)
router.put('/:id', updateEmployeeHandler)
router.patch('/:id/status', updateEmployeeStatusHandler)
router.delete('/:id', deleteEmployeeHandler)

export default router
