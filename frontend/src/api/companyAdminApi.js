import api from './axios'

export const getCompanyAdminContext = () => api.get('/admin/context').then((r) => r.data)
