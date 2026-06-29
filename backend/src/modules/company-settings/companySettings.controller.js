import {
  addHoliday,
  deleteHoliday,
  getCompanySettings,
  updateAttendanceRules,
  updateCompanyProfile,
  updateOfficeTiming,
  updatePayrollSettings,
  updateWorkingDays
} from './companySettings.service.js'

const getContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

export const getCompanySettingsHandler = async (req, res, next) => {
  try {
    res.json(await getCompanySettings(getContext(req)))
  } catch (error) {
    next(error)
  }
}

export const updateCompanyProfileHandler = async (req, res, next) => {
  try {
    res.json(await updateCompanyProfile(getContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const updateOfficeTimingHandler = async (req, res, next) => {
  try {
    res.json(await updateOfficeTiming(getContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const updateWorkingDaysHandler = async (req, res, next) => {
  try {
    res.json(await updateWorkingDays(getContext(req), req.body?.workingDays))
  } catch (error) {
    next(error)
  }
}

export const updateAttendanceRulesHandler = async (req, res, next) => {
  try {
    res.json(await updateAttendanceRules(getContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const updatePayrollSettingsHandler = async (req, res, next) => {
  try {
    res.json(await updatePayrollSettings(getContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const addHolidayHandler = async (req, res, next) => {
  try {
    res.status(201).json(await addHoliday(getContext(req), req.body))
  } catch (error) {
    next(error)
  }
}

export const deleteHolidayHandler = async (req, res, next) => {
  try {
    res.json(await deleteHoliday(getContext(req), req.params.id))
  } catch (error) {
    next(error)
  }
}
