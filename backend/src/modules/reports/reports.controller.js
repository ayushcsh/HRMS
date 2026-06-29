import {
  generateReport,
  getReportDownloadFile,
  listReports
} from './reports.service.js'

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

export const listReportsHandler = async (req, res, next) => {
  try {
    res.json(await listReports(req.query))
  } catch (error) {
    next(error)
  }
}

export const generateReportHandler = async (req, res, next) => {
  try {
    res.status(201).json(await generateReport(req.body, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}

export const downloadReportHandler = async (req, res, next) => {
  try {
    const file = await getReportDownloadFile(req.params.jobId, getActor(req), getRequestMeta(req))
    res.setHeader('Content-Type', file.mimeType)
    res.setHeader('Content-Length', String(file.fileSize))
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`)
    res.send(file.buffer)
  } catch (error) {
    next(error)
  }
}
