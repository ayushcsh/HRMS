import {
  getAttendanceReport,
  getCompanyReportSummary,
  getDepartmentsReport,
  getEmployeesReport,
  getLeavesReport,
  getPayrollReport
} from './companyReports.service.js'

const getTenantContext = (req) => ({
  tenantDb: req.tenantDb,
  company: req.company,
  authUser: req.authUser
})

export const getCompanyReportsHandler = async (req, res, next) => {
  try {
    res.json(await getCompanyReportSummary(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getCompanyReportsSummaryHandler = async (req, res, next) => {
  try {
    res.json(await getCompanyReportSummary(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getCompanyReportsEmployeesHandler = async (req, res, next) => {
  try {
    res.json(await getEmployeesReport(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getCompanyReportsAttendanceHandler = async (req, res, next) => {
  try {
    res.json(await getAttendanceReport(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getCompanyReportsLeavesHandler = async (req, res, next) => {
  try {
    res.json(await getLeavesReport(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getCompanyReportsPayrollHandler = async (req, res, next) => {
  try {
    res.json(await getPayrollReport(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

export const getCompanyReportsDepartmentsHandler = async (req, res, next) => {
  try {
    res.json(await getDepartmentsReport(getTenantContext(req), req.query))
  } catch (error) {
    next(error)
  }
}

