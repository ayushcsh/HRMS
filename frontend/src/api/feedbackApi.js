import api from './axios'

const scopeBase = {
  admin: '/admin/feedback',
  hr: '/hr/feedback',
  manager: '/manager/feedback',
  employee: '/employee/feedback'
}

const baseFor = (scope = 'employee') => scopeBase[scope] || scopeBase.employee

export const listFeedback = (scope, params) =>
  api.get(baseFor(scope), { params }).then((res) => res.data)

export const createFeedback = (scope, payload) =>
  api.post(baseFor(scope), payload).then((res) => res.data)

export const updateFeedback = (scope, id, payload) =>
  api.put(`${baseFor(scope)}/${id}`, payload).then((res) => res.data)

export const updateFeedbackStatus = (scope, id, payload) =>
  api.patch(`${baseFor(scope)}/${id}/status`, payload).then((res) => res.data)

export const deleteFeedback = (scope, id) =>
  api.delete(`${baseFor(scope)}/${id}`).then((res) => res.data)
