import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import {
  getCompanyReportsAttendanceHandler,
  getCompanyReportsDepartmentsHandler,
  getCompanyReportsEmployeesHandler,
  getCompanyReportsHandler,
  getCompanyReportsLeavesHandler,
  getCompanyReportsPayrollHandler,
  getCompanyReportsSummaryHandler
} from './companyReports.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['admin', 'hr']))
router.use(tenantRequired)

router.get('/', getCompanyReportsHandler)
router.get('/summary', getCompanyReportsSummaryHandler)
router.get('/employees', getCompanyReportsEmployeesHandler)
router.get('/attendance', getCompanyReportsAttendanceHandler)
router.get('/leaves', getCompanyReportsLeavesHandler)
router.get('/payroll', getCompanyReportsPayrollHandler)
router.get('/departments', getCompanyReportsDepartmentsHandler)

export default router
