import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import {
  downloadReportHandler,
  generateReportHandler,
  listReportsHandler
} from './reports.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['platform_admin']))

router.get('/', listReportsHandler)
router.post('/generate', generateReportHandler)
router.get('/download/:jobId', downloadReportHandler)

export default router
