import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import {
  assignCompaniesHandler,
  assignRoleToAdminHandler,
  createAdminHandler,
  createRoleHandler,
  deleteAdminHandler,
  getAdminActivityLogsHandler,
  getAdminByIdHandler,
  fetchRolesHandler,
  listAdminsHandler,
  resetAdminPasswordHandler,
  updateAdminHandler,
  updateAdminStatusHandler,
  updateRolePermissionsHandler
} from './admin.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['platform_admin']))

router.get('/', listAdminsHandler)
router.post('/', createAdminHandler)
router.get('/roles', fetchRolesHandler)
router.post('/roles', createRoleHandler)
router.put('/roles/:id/permissions', updateRolePermissionsHandler)
router.get('/logs/activity', getAdminActivityLogsHandler)
router.get('/:id', getAdminByIdHandler)
router.put('/:id', updateAdminHandler)
router.delete('/:id', deleteAdminHandler)
router.patch('/:id/status', updateAdminStatusHandler)
router.patch('/:id/reset-password', resetAdminPasswordHandler)
router.patch('/:id/companies', assignCompaniesHandler)
router.patch('/:id/role', assignRoleToAdminHandler)

export default router
