import {
  addManualAuditLog,
  exportAuditLogs,
  getSecuritySettings,
  listAuditLogs,
  updateSecuritySettings
} from './auditSecurity.service.js'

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

export const listAuditLogsHandler = async (req, res, next) => {
  try {
    res.json(await listAuditLogs(req.query))
  } catch (error) {
    next(error)
  }
}

export const addManualAuditLogHandler = async (req, res, next) => {
  try {
    res.status(201).json(await addManualAuditLog(req.body, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}

export const exportAuditLogsHandler = async (req, res, next) => {
  try {
    res.json(await exportAuditLogs({
      ...req.query,
      actor: getActor(req),
      requestMeta: getRequestMeta(req)
    }))
  } catch (error) {
    next(error)
  }
}

export const getSecuritySettingsHandler = async (_req, res, next) => {
  try {
    res.json(await getSecuritySettings())
  } catch (error) {
    next(error)
  }
}

export const updateSecuritySettingsHandler = async (req, res, next) => {
  try {
    res.json(await updateSecuritySettings(req.body, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}
