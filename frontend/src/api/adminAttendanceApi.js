import api from './axios'

const normalizeItems = (payload) => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.items)) return payload.items
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.records)) return payload.records
  return []
}

const summarizeAttendance = (records = []) => {
  const summary = { total: records.length, present: 0, absent: 0, halfDay: 0, late: 0, leave: 0, workingHours: 0 }
  for (const record of records) {
    const status = String(record?.status || '').toLowerCase()
    if (status === 'present' || status === 'wfh' || status === 'work_from_home') summary.present += 1
    else if (status === 'late') summary.late += 1
    else if (status === 'half-day' || status === 'half_day') summary.halfDay += 1
    else if (status === 'leave' || status === 'on_leave') summary.leave += 1
    else if (status === 'absent' || status === 'holiday' || status === 'missed') summary.absent += 1
    summary.workingHours += Number(record?.workingHours || 0)
  }
  summary.workingHours = Math.round(summary.workingHours * 100) / 100
  return summary
}

const toCsv = (rows = []) => {
  const headers = ['Employee', 'Employee ID', 'Department', 'Date', 'Check In', 'Check Out', 'Working Hours', 'Status']
  const quote = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`
  const lines = [headers.map(quote).join(',')]
  for (const row of rows) {
    lines.push([
      row.employeeName || row.name || '',
      row.employeeId || row.userId || row.id || '',
      row.departmentName || row.department || '',
      String(row.date || row.dateKey || '').slice(0, 10),
      row.checkIn || '',
      row.checkOut || '',
      Number(row.workingHours || 0).toFixed(2),
      row.status || ''
    ].map(quote).join(','))
  }
  return `${lines.join('\n')}\n`
}

export const getAttendance = (params = {}) =>
  api.get('/attendance', { params }).then((res) => ({ data: normalizeItems(res.data), raw: res.data }))

export const getTodayAttendance = (params = {}) =>
  api.get('/attendance/today', { params }).then((res) => {
    const records = normalizeItems(res.data)
    return {
      data: records,
      summary: res.data?.summary || summarizeAttendance(records)
    }
  })

export const getMonthlyAttendance = (params = {}) =>
  api.get('/attendance/monthly', { params }).then((res) => {
    const records = normalizeItems(res.data?.data || res.data)
    const summary = res.data?.data?.summary || summarizeAttendance(records)
    return { data: { records, summary } }
  })

export const markManualAttendance = (payload) =>
  api.post('/attendance/manual', payload).then((res) => res.data)

export const updateAttendance = (id, payload) =>
  api.put(`/attendance/${id}`, payload).then((res) => res.data)

export const getMyTodayAttendance = () =>
  api.get('/attendance/my-today').then((res) => res.data)

export const enrollAttendanceFace = (faceDescriptor) => api.post('/attendance/manual', { faceDescriptor }).then((res) => res.data)

export const punchInAttendance = (payload = {}) =>
  api.post('/attendance/check-in', payload).then((res) => res.data)

export const punchOutAttendance = (payload = {}) =>
  api.post('/attendance/check-out', payload).then((res) => res.data)

export const exportAttendance = async (params) => {
  const response = await api.get('/attendance', { params })
  const rows = normalizeItems(response.data)
  return new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8;' })
}

export const getDepartments = (params) => api.get('/admin/departments', { params }).then((r) => r.data)
export const getEmployees = (params) => api.get('/attendance/roster', { params }).then((r) => r.data)
