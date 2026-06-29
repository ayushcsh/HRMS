import api from './axios'

const withLegacyData = (res) => {
  const data = res?.data
  return { ...res, data }
}

const withLegacyRecords = (res) => {
  const data = res?.data || {}
  const records = data?.records || res?.items || res?.data || []
  return { ...res, data: { ...data, records } }
}

export const getAdminReports = (params) => api.get('/hr/reports', { params }).then((r) => withLegacyData(r.data))
export const getEmployeesReport = (params) => api.get('/hr/reports/employees', { params }).then((r) => withLegacyRecords(r.data))
export const getAttendanceReport = (params) => api.get('/hr/reports/attendance', { params }).then((r) => withLegacyRecords(r.data))
export const getLeavesReport = (params) => api.get('/hr/reports/leaves', { params }).then((r) => withLegacyRecords(r.data))
export const getPayrollReport = (params) => api.get('/hr/reports/payroll', { params }).then((r) => withLegacyRecords(r.data))
export const getDepartmentsReport = (params) => api.get('/hr/reports/departments', { params }).then((r) => withLegacyRecords(r.data))
export const getSummaryReport = (params) => api.get('/hr/reports/summary', { params }).then((r) => withLegacyData(r.data))

export const getDepartments = async (params) => {
  try {
    const response = await api.get('/hr/departments', { params })
    const data = response.data?.data || response.data?.items || []
    if (data.length > 0) return { ...response.data, data }
  } catch (_error) {
    // Fall back to report-safe department data below.
  }

  const reportResponse = await getDepartmentsReport(params)
  const data = reportResponse?.data?.records || []
  return { ...reportResponse, data, items: data }
}
export const getEmployees = (params) => api.get('/hr/employees', { params }).then((r) => ({ ...r.data, data: r.data?.data || r.data?.items || [] }))
