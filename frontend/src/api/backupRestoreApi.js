import api from './axios'

export const getBackupOverview = () => api.get('/super-admin/backup/overview').then((r) => r.data)
export const getBackupSettings = () => api.get('/super-admin/backup/settings').then((r) => r.data)
export const saveBackupSettings = (payload) => api.put('/super-admin/backup/settings', payload).then((r) => r.data)
export const listBackupLogs = (params) => api.get('/super-admin/backup/logs', { params }).then((r) => r.data)
export const runBackup = (payload) => api.post('/super-admin/backup/run', payload).then((r) => r.data)
export const downloadBackup = (jobId) => api.get(`/super-admin/backup/download/${jobId}`, { responseType: 'blob' })
