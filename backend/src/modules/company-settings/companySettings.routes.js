import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import {
  addHolidayHandler,
  deleteHolidayHandler,
  getCompanySettingsHandler,
  updateAttendanceRulesHandler,
  updateCompanyProfileHandler,
  updateOfficeTimingHandler,
  updatePayrollSettingsHandler,
  updateWorkingDaysHandler
} from './companySettings.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['admin', 'hr']))
router.use(tenantRequired)

router.get('/', getCompanySettingsHandler)
router.put('/company-profile', updateCompanyProfileHandler)
router.put('/office-timing', updateOfficeTimingHandler)
router.put('/working-days', updateWorkingDaysHandler)
router.put('/attendance-rules', updateAttendanceRulesHandler)
router.put('/payroll', updatePayrollSettingsHandler)
router.post('/holidays', addHolidayHandler)
router.delete('/holidays/:id', deleteHolidayHandler)

export default router
