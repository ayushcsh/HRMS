import api from './axios'

export const listPerformanceReviews = (params) => api.get('/hr/performance', { params }).then((r) => r.data)
export const createPerformanceReview = (payload) => api.post('/hr/performance', payload).then((r) => r.data)
export const updatePerformanceReview = (id, payload) => api.put(`/hr/performance/${id}`, payload).then((r) => r.data)
export const deletePerformanceReview = (id) => api.delete(`/hr/performance/${id}`).then((r) => r.data)
export const archivePerformanceReview = (id) => api.patch(`/hr/performance/${id}/archive`).then((r) => r.data)
