import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import {
  addManualAuditLogHandler,
  exportAuditLogsHandler,
  getSecuritySettingsHandler,
  listAuditLogsHandler,
  updateSecuritySettingsHandler
} from './auditSecurity.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['platform_admin']))

router.get('/logs', listAuditLogsHandler)
router.post('/logs', addManualAuditLogHandler)
router.get('/logs/export', exportAuditLogsHandler)
router.get('/settings', getSecuritySettingsHandler)
router.put('/settings', updateSecuritySettingsHandler)

export default router
