import axios from 'axios'
import { getToken, logout } from '../utils/auth'
import { redirectToLogin } from '../utils/navigation'
import { handleDemoRequest, isDemoMode } from '../mocks/demoApi'

const API_ROOT = import.meta.env.VITE_API_URL || 'http://localhost:5001'
const baseURL = API_ROOT.replace(/\/$/, '')

const api = axios.create({
  baseURL
})

const liveAdapter = axios.getAdapter ? axios.getAdapter(axios.defaults.adapter) : null
const isNetworkFailure = (error) => {
  if (!error) return false
  if (error.response) return false
  const message = String(error.message || '').toLowerCase()
  return message.includes('network error') || message.includes('failed to fetch') || message.includes('timeout')
}

api.defaults.adapter = async (config) => {
  if (isDemoMode()) {
    return handleDemoRequest(config)
  }
  if (liveAdapter) {
    return liveAdapter(config)
  }
  throw new Error('No HTTP adapter is available')
}

api.interceptors.request.use((config) => {
  const token = getToken()

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    if (status === 401) {
      logout()
      redirectToLogin()
    }
    return Promise.reject(error)
  }
)

export default api
