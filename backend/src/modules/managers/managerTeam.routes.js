import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import { getEmployeeById, listEmployees } from '../employees/employees.service.js'

const router = Router()

const getTenantContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

router.use(authRequired)
router.use(allowRoles(['admin', 'hr', 'manager']))
router.use(tenantRequired)

router.get('/', async (req, res, next) => {
  try {
    res.json(await listEmployees(getTenantContext(req), { ...req.query, limit: req.query.limit || 1000 }))
  } catch (error) {
    next(error)
  }
})

router.get('/:id/details', async (req, res, next) => {
  try {
    res.json(await getEmployeeById(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
})

router.get('/:id', async (req, res, next) => {
  try {
    res.json(await getEmployeeById(getTenantContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
})

export default router
