import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import {
  createAIUsageLogHandler,
  createAutomationRuleHandler,
  getAIInsightsHandler,
  getAISettingsHandler,
  listAIUsageLogsHandler,
  listAutomationRulesHandler,
  updateAISettingsHandler,
  updateAutomationRuleHandler
} from './aiCenter.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['platform_admin']))

router.get('/insights', getAIInsightsHandler)
router.get('/settings', getAISettingsHandler)
router.put('/settings', updateAISettingsHandler)
router.get('/usage-logs', listAIUsageLogsHandler)
router.post('/usage-logs', createAIUsageLogHandler)
router.get('/automation-rules', listAutomationRulesHandler)
router.post('/automation-rules', createAutomationRuleHandler)
router.put('/automation-rules/:id', updateAutomationRuleHandler)

export default router
