import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import {
  downloadBackupHandler,
  getBackupOverviewHandler,
  getBackupSettingsHandler,
  listBackupLogsHandler,
  runBackupHandler,
  updateBackupSettingsHandler
} from './backupRestore.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['platform_admin']))

router.get('/overview', getBackupOverviewHandler)
router.get('/settings', getBackupSettingsHandler)
router.put('/settings', updateBackupSettingsHandler)
router.get('/logs', listBackupLogsHandler)
router.get('/download/:jobId', downloadBackupHandler)
router.post('/run', runBackupHandler)

export default router
