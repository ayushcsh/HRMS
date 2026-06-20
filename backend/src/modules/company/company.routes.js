import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import {
  addBranchHandler,
  createCompanyHandler,
  deleteBranchHandler,
  deleteCompanyHandler,
  getCompanyActivityLogsHandler,
  getCompanyByIdHandler,
  listCompaniesHandler,
  updateBrandingHandler,
  updateDomainHandler,
  updateBranchHandler,
  updateCompanyHandler,
  updateCompanyStatusHandler
} from './company.controller.js'

const router = Router()

router.use(authRequired)
router.use(allowRoles(['platform_admin']))

router.get('/', listCompaniesHandler)
router.get('/dropdown', listCompaniesHandler)
router.post('/', createCompanyHandler)
router.get('/:id', getCompanyByIdHandler)
router.put('/:id', updateCompanyHandler)
router.delete('/:id', deleteCompanyHandler)
router.patch('/:id/status', updateCompanyStatusHandler)
router.post('/:id/branches', addBranchHandler)
router.put('/:id/branches/:branchId', updateBranchHandler)
router.delete('/:id/branches/:branchId', deleteBranchHandler)
router.put('/:id/branding', updateBrandingHandler)
router.put('/:id/domain', updateDomainHandler)
router.get('/:id/activity-logs', getCompanyActivityLogsHandler)

export default router
