import { Router } from 'express'
import { authRequired } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import {
  checkInAttendanceHandler,
  checkOutAttendanceHandler,
  deleteAttendanceRecordHandler,
  getAttendanceRecordByIdHandler,
  getMonthlyAttendanceHandler,
  getMyTodayAttendanceHandler,
  getTodayAttendanceHandler,
  listAttendanceRecordsHandler,
  listAttendanceRosterHandler,
  markManualAttendanceHandler,
  resetTodayAttendanceHandler,
  updateAttendanceRecordHandler
} from './attendance.controller.js'

const router = Router()

router.use(authRequired)
router.use(tenantRequired)

router.get('/roster', listAttendanceRosterHandler)
router.get('/', listAttendanceRecordsHandler)
router.get('/today', getTodayAttendanceHandler)
router.get('/monthly', getMonthlyAttendanceHandler)
router.get('/my-today', getMyTodayAttendanceHandler)
router.post('/mark', markManualAttendanceHandler)
router.post('/manual', markManualAttendanceHandler)
router.post('/check-in', checkInAttendanceHandler)
router.post('/check-out', checkOutAttendanceHandler)
router.post('/reset-today', resetTodayAttendanceHandler)
router.get('/:id', getAttendanceRecordByIdHandler)
router.put('/:id', updateAttendanceRecordHandler)
router.delete('/:id', deleteAttendanceRecordHandler)

export default router
