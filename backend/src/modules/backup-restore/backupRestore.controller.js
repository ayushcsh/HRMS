import {
  getBackupDownloadFile,
  getBackupOverview,
  getBackupSettings,
  listBackupLogs,
  runBackup,
  updateBackupSettings
} from './backupRestore.service.js'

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

export const getBackupOverviewHandler = async (_req, res, next) => {
  try {
    res.json(await getBackupOverview())
  } catch (error) {
    next(error)
  }
}

export const getBackupSettingsHandler = async (_req, res, next) => {
  try {
    res.json(await getBackupSettings())
  } catch (error) {
    next(error)
  }
}

export const updateBackupSettingsHandler = async (req, res, next) => {
  try {
    res.json(await updateBackupSettings(req.body, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}

export const listBackupLogsHandler = async (req, res, next) => {
  try {
    res.json(await listBackupLogs(req.query))
  } catch (error) {
    next(error)
  }
}

export const runBackupHandler = async (req, res, next) => {
  try {
    res.status(201).json(await runBackup(req.body, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}

export const downloadBackupHandler = async (req, res, next) => {
  try {
    const file = await getBackupDownloadFile(req.params.jobId, getActor(req), getRequestMeta(req))
    res.setHeader('Content-Type', 'application/zip')
    res.setHeader('Content-Length', String(file.fileSize))
    res.download(file.absolutePath, file.fileName, (error) => {
      if (error && !res.headersSent) next(error)
    })
  } catch (error) {
    next(error)
  }
}
