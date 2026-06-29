import {
  deleteAttendanceRecord,
  getAttendanceRecordById,
  getMonthlyAttendanceSummary,
  getMyTodayAttendance,
  getTodayAttendanceSummary,
  listAttendanceRecords,
  listAttendanceRoster,
  markAttendance,
  resetTodayAttendance,
  updateAttendanceRecord
} from './attendance.service.js'

const getAttendanceContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

export const listAttendanceRosterHandler = async (req, res, next) => {
  try {
    res.json(await listAttendanceRoster(getAttendanceContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const listAttendanceRecordsHandler = async (req, res, next) => {
  try {
    res.json(await listAttendanceRecords(getAttendanceContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getTodayAttendanceHandler = async (req, res, next) => {
  try {
    res.json(await getTodayAttendanceSummary(getAttendanceContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getMonthlyAttendanceHandler = async (req, res, next) => {
  try {
    res.json(await getMonthlyAttendanceSummary(getAttendanceContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getAttendanceRecordByIdHandler = async (req, res, next) => {
  try {
    res.json(await getAttendanceRecordById(getAttendanceContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}

export const markAttendanceHandler = async (req, res, next) => {
  try {
    res.status(201).json(await markAttendance(getAttendanceContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const markManualAttendanceHandler = markAttendanceHandler

export const checkInAttendanceHandler = async (req, res, next) => {
  try {
    res.status(201).json(await markAttendance(getAttendanceContext(req), { ...req.body, action: 'check_in' }))
  } catch (error) {
    next(error)
  }
}

export const checkOutAttendanceHandler = async (req, res, next) => {
  try {
    res.status(201).json(await markAttendance(getAttendanceContext(req), { ...req.body, action: 'check_out' }))
  } catch (error) {
    next(error)
  }
}

export const getMyTodayAttendanceHandler = async (req, res, next) => {
  try {
    res.json(await getMyTodayAttendance(getAttendanceContext(req)))
  } catch (error) {
    next(error)
  }
}

export const resetTodayAttendanceHandler = async (req, res, next) => {
  try {
    res.json(await resetTodayAttendance(getAttendanceContext(req)))
  } catch (error) {
    next(error)
  }
}

export const updateAttendanceRecordHandler = async (req, res, next) => {
  try {
    res.json(await updateAttendanceRecord(getAttendanceContext(req), req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const deleteAttendanceRecordHandler = async (req, res, next) => {
  try {
    res.json(await deleteAttendanceRecord(getAttendanceContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}
