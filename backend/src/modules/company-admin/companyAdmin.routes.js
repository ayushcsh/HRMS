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
} from '../managers/managers.controller.js'
import {
  createHRProfileHandler,
  deleteHRProfileHandler,
  getCompanyContextHandler,
  listHRProfilesHandler,
  updateHRProfileHandler,
  updateHRStatusHandler
} from './companyAdmin.controller.js'

const router = Router()

router.use(authRequired)
router.use(tenantRequired)

router.get('/context', allowRoles(['admin', 'hr']), getCompanyContextHandler)

router.get('/managers', allowRoles(['admin', 'hr']), listManagersHandler)
router.post('/managers', allowRoles(['admin', 'hr']), createManagerHandler)
router.get('/managers/:id', allowRoles(['admin', 'hr']), getManagerByIdHandler)
router.put('/managers/:id', allowRoles(['admin', 'hr']), updateManagerHandler)
router.patch('/managers/:id/status', allowRoles(['admin', 'hr']), updateManagerStatusHandler)
router.patch('/managers/:id/assign-employees', allowRoles(['admin', 'hr']), assignManagerEmployeesHandler)
router.delete('/managers/:id', allowRoles(['admin', 'hr']), deleteManagerHandler)

router.get('/hr', allowRoles(['admin']), listHRProfilesHandler)
router.post('/hr', allowRoles(['admin']), createHRProfileHandler)
router.put('/hr/:id', allowRoles(['admin']), updateHRProfileHandler)
router.delete('/hr/:id', allowRoles(['admin']), deleteHRProfileHandler)
router.patch('/hr/:id/status', allowRoles(['admin']), updateHRStatusHandler)

export default router
