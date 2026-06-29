import {
  createAIUsageLog,
  createAutomationRule,
  getAIInsights,
  getAISettings,
  listAIUsageLogs,
  listAutomationRules,
  updateAISettings,
  updateAutomationRule
} from './aiCenter.service.js'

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

export const getAIInsightsHandler = async (req, res, next) => {
  try {
    res.json(await getAIInsights(req.query.module, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}

export const getAISettingsHandler = async (_req, res, next) => {
  try {
    res.json(await getAISettings())
  } catch (error) {
    next(error)
  }
}

export const updateAISettingsHandler = async (req, res, next) => {
  try {
    res.json(await updateAISettings(req.body, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}

export const listAIUsageLogsHandler = async (req, res, next) => {
  try {
    res.json(await listAIUsageLogs(req.query))
  } catch (error) {
    next(error)
  }
}

export const createAIUsageLogHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createAIUsageLog(req.body, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}

export const listAutomationRulesHandler = async (_req, res, next) => {
  try {
    res.json(await listAutomationRules())
  } catch (error) {
    next(error)
  }
}

export const createAutomationRuleHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createAutomationRule(req.body, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateAutomationRuleHandler = async (req, res, next) => {
  try {
    res.json(await updateAutomationRule(req.params.id, req.body, getActor(req), getRequestMeta(req)))
  } catch (error) {
    next(error)
  }
}
