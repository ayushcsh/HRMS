import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import {
  getSystemSettingsHandler,
  updateSystemSettingsHandler
} from './systemSettings.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['platform_admin']))

router.get('/', getSystemSettingsHandler)
router.put('/', updateSystemSettingsHandler)

export default router
