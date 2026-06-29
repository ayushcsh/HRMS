import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import {
  getFeatureFlagsHandler,
  getRoleModuleAccessHandler,
  getUsageLimitsHandler,
  updateFeatureFlagsHandler,
  updateRoleModuleAccessHandler,
  updateUsageLimitsHandler
} from './featureManagement.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['platform_admin']))

router.get('/', getFeatureFlagsHandler)
router.put('/', updateFeatureFlagsHandler)
router.get('/role-module-access', getRoleModuleAccessHandler)
router.put('/role-module-access', updateRoleModuleAccessHandler)
router.get('/usage-limits', getUsageLimitsHandler)
router.put('/usage-limits', updateUsageLimitsHandler)

export default router
