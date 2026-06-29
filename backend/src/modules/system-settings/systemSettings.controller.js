import {
  getSystemSettings,
  updateSystemSettings
} from './systemSettings.service.js'

const getActor = (req) => ({
  userId: req.user?.id || null,
  actorName: req.user?.name || 'Super Admin',
  actorEmail: req.user?.email || '',
  actorRole: req.user?.role || '',
  panel: 'super_admin'
})

const getRequestMeta = (req) => ({
  ip: req.headers['x-forwarded-for'] || req.ip || req.socket?.remoteAddress || '',
  userAgent: req.headers['user-agent'] || ''
})

export const getSystemSettingsHandler = async (_req, res, next) => {
  try {
    res.json(await getSystemSettings())
  } catch (error) {
    next(error)
  }
}

export const updateSystemSettingsHandler = async (req, res, next) => {
  try {
    res.json(await updateSystemSettings(req.body, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}
