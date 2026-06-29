import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import {
  createDepartmentHandler,
  deleteDepartmentHandler,
  getDepartmentByIdHandler,
  listDepartmentEmployeesHandler,
  listDepartmentOptionsHandler,
  listDepartmentsHandler,
  updateDepartmentHandler,
  updateDepartmentStatusHandler
} from './departments.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['admin', 'hr']))
router.use(tenantRequired)

router.get('/', listDepartmentsHandler)
router.get('/dropdown', listDepartmentOptionsHandler)
router.post('/', createDepartmentHandler)
router.get('/:id/employees', listDepartmentEmployeesHandler)
router.get('/:id', getDepartmentByIdHandler)
router.put('/:id', updateDepartmentHandler)
router.patch('/:id/status', updateDepartmentStatusHandler)
router.delete('/:id', deleteDepartmentHandler)

export default router
