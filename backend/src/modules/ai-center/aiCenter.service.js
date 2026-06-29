import mongoose from 'mongoose'
import { AISetting } from '../../models/aiSetting.model.js'
import { AIInsight } from '../../models/aiInsight.model.js'
import { AIUsageLog } from '../../models/aiUsageLog.model.js'
import { AIAutomationRule } from '../../models/aiAutomationRule.model.js'
import { Company } from '../../models/company.model.js'
import { Payment } from '../../models/payment.model.js'
import { Subscription } from '../../models/subscription.model.js'
import { User } from '../../models/user.model.js'
import { createAuditLog } from '../audit-security/auditSecurity.service.js'

export const AI_INSIGHT_MODULES = [
  'AI Dashboard',
  'AI Attendance Insights',
  'AI Attrition Prediction',
  'AI Payroll Analytics',
  'AI Usage Analytics'
]

export const AI_AUTOMATION_MODULES = ['AI Chatbot', 'AI Auto Reports', 'AI Automation Rules']
export const AI_RISK_MODULES = ['AI Fraud Detection']
export const AI_ALL_MODULES = [...AI_INSIGHT_MODULES, ...AI_AUTOMATION_MODULES, ...AI_RISK_MODULES]

export const DEFAULT_AI_SETTINGS = {
  providerMode: 'internal',
  modelMode: 'balanced',
  autoReportFrequency: 'weekly',
  chatbotTone: 'professional',
  fraudSensitivity: 'medium',
  enabledModules: AI_ALL_MODULES,
  dailyUsageLimit: 1000,
  monthlyBudgetLimit: 0,
  retainUsageLogsDays: 180,
  allowSensitiveDataInPrompts: false,
  requireHumanApprovalForAutomation: true
}

const DEFAULT_RULES = [
  {
    name: 'Attrition Alert',
    module: 'AI Attrition Prediction',
    trigger: 'risk_score > 80',
    action: 'notify_hr_head',
    enabled: true
  },
  {
    name: 'Payroll Anomaly Alert',
    module: 'AI Payroll Analytics',
    trigger: 'anomaly_severity = high',
    action: 'create_audit_ticket',
    enabled: true
  },
  {
    name: 'AI Usage Limit Alert',
    module: 'AI Usage Analytics',
    trigger: 'daily_usage > 80%',
    action: 'notify_platform_admin',
    enabled: true
  }
]

const COMPLETED_PAYMENT_STATUSES = new Set(['completed', 'paid', 'success'])
const FAILED_PAYMENT_STATUSES = new Set(['failed', 'refunded'])

const toId = (value) => String(value || '')

const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))

const pct = (value, total) => {
  if (!total) return 0
  return Math.round((Number(value || 0) / Number(total || 0)) * 100)
}

const signedTrend = (current, previous) => {
  if (!previous && !current) return '0%'
  if (!previous) return '+100%'
  const change = Math.round(((current - previous) / previous) * 100)
  return `${change >= 0 ? '+' : ''}${change}%`
}

const sum = (items, selector) => items.reduce((total, item) => total + Number(selector(item) || 0), 0)

const normalizeSettings = (input = {}) => {
  const source = input && typeof input === 'object' ? input : {}
  const enabledModules = Array.isArray(source.enabledModules)
    ? source.enabledModules.filter((moduleName) => AI_ALL_MODULES.includes(moduleName))
    : DEFAULT_AI_SETTINGS.enabledModules

  return {
    providerMode: ['internal', 'openai', 'custom'].includes(source.providerMode) ? source.providerMode : DEFAULT_AI_SETTINGS.providerMode,
    modelMode: ['fast', 'balanced', 'accurate'].includes(source.modelMode) ? source.modelMode : DEFAULT_AI_SETTINGS.modelMode,
    autoReportFrequency: ['daily', 'weekly', 'monthly'].includes(source.autoReportFrequency) ? source.autoReportFrequency : DEFAULT_AI_SETTINGS.autoReportFrequency,
    chatbotTone: String(source.chatbotTone || DEFAULT_AI_SETTINGS.chatbotTone).trim(),
    fraudSensitivity: ['low', 'medium', 'high'].includes(source.fraudSensitivity) ? source.fraudSensitivity : DEFAULT_AI_SETTINGS.fraudSensitivity,
    enabledModules: enabledModules.length ? enabledModules : DEFAULT_AI_SETTINGS.enabledModules,
    dailyUsageLimit: Math.max(Number(source.dailyUsageLimit) || DEFAULT_AI_SETTINGS.dailyUsageLimit, 0),
    monthlyBudgetLimit: Math.max(Number(source.monthlyBudgetLimit) || DEFAULT_AI_SETTINGS.monthlyBudgetLimit, 0),
    retainUsageLogsDays: Math.max(Number(source.retainUsageLogsDays) || DEFAULT_AI_SETTINGS.retainUsageLogsDays, 30),
    allowSensitiveDataInPrompts: Boolean(source.allowSensitiveDataInPrompts),
    requireHumanApprovalForAutomation: source.requireHumanApprovalForAutomation === undefined
      ? DEFAULT_AI_SETTINGS.requireHumanApprovalForAutomation
      : Boolean(source.requireHumanApprovalForAutomation)
  }
}

const toInsightPayload = (insight) => ({
  id: toId(insight._id),
  _id: toId(insight._id),
  module: insight.module,
  score: insight.score,
  trend: insight.trend,
  confidence: insight.confidence,
  highlights: insight.highlights || [],
  metrics: insight.metrics || {},
  dataSources: insight.dataSources || [],
  generatedAt: insight.generatedAt,
  generatedByName: insight.generatedByName || 'System'
})

const toUsageLogPayload = (log) => ({
  id: toId(log._id),
  _id: toId(log._id),
  module: log.module,
  action: log.action,
  usageCount: log.usageCount,
  actor: log.actor,
  actorRole: log.actorRole,
  status: log.status,
  tokensUsed: log.tokensUsed,
  costEstimate: log.costEstimate,
  metadata: log.metadata || {},
  dateTime: log.dateTime
})

const toRulePayload = (rule) => ({
  id: toId(rule._id),
  _id: toId(rule._id),
  name: rule.name,
  module: rule.module,
  trigger: rule.trigger,
  action: rule.action,
  enabled: Boolean(rule.enabled),
  lastRunAt: rule.lastRunAt,
  runCount: rule.runCount || 0,
  createdAt: rule.createdAt,
  updatedAt: rule.updatedAt
})

const ensureAISettingsDocument = async () => {
  let setting = await AISetting.findOne({ scope: 'platform' })
  if (!setting) {
    setting = await AISetting.create({
      scope: 'platform',
      settings: DEFAULT_AI_SETTINGS,
      updatedByName: 'System'
    })

    await createAuditLog({
      actor: { actorName: 'System' },
      category: 'Configuration Changes',
      module: 'AI Center',
      action: 'AI_SETTINGS_INITIALIZED',
      description: 'Default AI Center settings were created.',
      targetType: 'ai_settings',
      after: setting.settings,
      severity: 'medium'
    })
    return setting
  }

  const normalized = normalizeSettings({ ...DEFAULT_AI_SETTINGS, ...(setting.settings || {}) })
  if (JSON.stringify(normalized) !== JSON.stringify(setting.settings || {})) {
    setting.settings = normalized
    setting.markModified('settings')
    await setting.save()
  }
  return setting
}

const ensureDefaultAutomationRules = async () => {
  await Promise.all(DEFAULT_RULES.map((rule) => AIAutomationRule.updateOne(
    { name: rule.name },
    { $setOnInsert: rule },
    { upsert: true }
  )))
}

const getActorName = (actor = {}) => actor.actorName || actor.name || 'Super Admin'

const createUsageLogRecord = async (payload = {}, actor = {}) => {
  const moduleName = AI_ALL_MODULES.includes(payload.module) ? payload.module : 'AI Dashboard'
  const log = await AIUsageLog.create({
    companyId: payload.companyId && mongoose.Types.ObjectId.isValid(payload.companyId) ? payload.companyId : null,
    module: moduleName,
    action: String(payload.action || 'RUN_AI').trim(),
    usageCount: Math.max(Number(payload.usageCount) || 1, 1),
    actorUserId: actor.userId && mongoose.Types.ObjectId.isValid(actor.userId) ? actor.userId : null,
    actor: payload.actor || getActorName(actor),
    actorRole: actor.actorRole || actor.role || '',
    status: payload.status === 'failed' ? 'failed' : 'success',
    tokensUsed: Math.max(Number(payload.tokensUsed) || 0, 0),
    costEstimate: Math.max(Number(payload.costEstimate) || 0, 0),
    metadata: payload.metadata || {},
    dateTime: new Date()
  })
  return log
}

const collectPlatformStats = async () => {
  const now = new Date()
  const currentWindowStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const previousWindowStart = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000)

  const [companies, users, payments, subscriptions, usageLogs, rules] = await Promise.all([
    Company.find({}).select('status plan employeeLimit storageLimit storageUsage branches createdAt').lean(),
    User.find({}).select('role status lastLogin createdAt').lean(),
    Payment.find({}).select('amount status transactionDate createdAt').lean(),
    Subscription.find({}).select('status billingCycle createdAt').lean(),
    AIUsageLog.find({ dateTime: { $gte: previousWindowStart } }).select('module action usageCount status dateTime').lean(),
    AIAutomationRule.find({}).select('enabled module runCount').lean()
  ])

  const currentPayments = payments.filter((payment) => new Date(payment.transactionDate || payment.createdAt) >= currentWindowStart)
  const previousPayments = payments.filter((payment) => {
    const date = new Date(payment.transactionDate || payment.createdAt)
    return date >= previousWindowStart && date < currentWindowStart
  })
  const currentUsage = usageLogs.filter((log) => new Date(log.dateTime || log.createdAt) >= currentWindowStart)
  const previousUsage = usageLogs.filter((log) => {
    const date = new Date(log.dateTime || log.createdAt)
    return date >= previousWindowStart && date < currentWindowStart
  })
  const completedPayments = payments.filter((payment) => COMPLETED_PAYMENT_STATUSES.has(String(payment.status || '').toLowerCase()))
  const failedPayments = payments.filter((payment) => FAILED_PAYMENT_STATUSES.has(String(payment.status || '').toLowerCase()))
  const activeCompanies = companies.filter((company) => company.status === 'active')
  const suspendedCompanies = companies.filter((company) => ['suspended', 'expired'].includes(company.status))
  const activeUsers = users.filter((user) => user.status === 'active')
  const riskyUsers = users.filter((user) => ['inactive', 'suspended', 'locked'].includes(user.status))

  const revenue30d = sum(
    currentPayments.filter((payment) => COMPLETED_PAYMENT_STATUSES.has(String(payment.status || '').toLowerCase())),
    (payment) => payment.amount
  )
  const previousRevenue30d = sum(
    previousPayments.filter((payment) => COMPLETED_PAYMENT_STATUSES.has(String(payment.status || '').toLowerCase())),
    (payment) => payment.amount
  )
  const usage30d = sum(currentUsage, (log) => log.usageCount || 1)
  const previousUsage30d = sum(previousUsage, (log) => log.usageCount || 1)
  const totalEmployeeLimit = sum(companies, (company) => company.employeeLimit)
  const totalStorageLimit = sum(companies, (company) => company.storageLimit)
  const usedStorage = sum(companies, (company) => company.storageUsage?.usedStorage)
  const totalBranches = sum(companies, (company) => Array.isArray(company.branches) ? company.branches.length : 0)
  const activeSubscriptions = subscriptions.filter((subscription) => ['active', 'trial'].includes(subscription.status))
  const enabledRules = rules.filter((rule) => rule.enabled)

  return {
    totalCompanies: companies.length,
    activeCompanies: activeCompanies.length,
    suspendedCompanies: suspendedCompanies.length,
    activeCompanyRate: pct(activeCompanies.length, companies.length),
    totalUsers: users.length,
    activeUsers: activeUsers.length,
    riskyUsers: riskyUsers.length,
    activeUserRate: pct(activeUsers.length, users.length),
    totalEmployeeLimit,
    totalStorageLimit,
    usedStorage,
    storageUsageRate: pct(usedStorage, totalStorageLimit),
    totalBranches,
    totalPayments: payments.length,
    completedPayments: completedPayments.length,
    failedPayments: failedPayments.length,
    paymentSuccessRate: pct(completedPayments.length, payments.length),
    revenue30d,
    previousRevenue30d,
    revenueTrend: signedTrend(revenue30d, previousRevenue30d),
    activeSubscriptions: activeSubscriptions.length,
    subscriptions: subscriptions.length,
    usage30d,
    previousUsage30d,
    usageTrend: signedTrend(usage30d, previousUsage30d),
    failedAIUsage30d: currentUsage.filter((log) => log.status === 'failed').length,
    automationRules: rules.length,
    enabledAutomationRules: enabledRules.length,
    automationRunCount: sum(rules, (rule) => rule.runCount)
  }
}

const buildInsightFromStats = (moduleName, stats, settings) => {
  const dataSources = ['companies', 'users', 'payments', 'subscriptions', 'ai_usage_logs', 'ai_automation_rules']
  const activeCompanyRate = stats.activeCompanyRate || 0
  const paymentSuccessRate = stats.paymentSuccessRate || 0
  const activeUserRate = stats.activeUserRate || 0
  const storageScore = 100 - Math.min(stats.storageUsageRate || 0, 100)

  if (moduleName === 'AI Attendance Insights') {
    const score = Math.round(clamp((activeUserRate * 0.55) + (activeCompanyRate * 0.35) + (storageScore * 0.1)))
    return {
      module: moduleName,
      score,
      trend: stats.usageTrend,
      confidence: stats.totalUsers ? 72 : 50,
      highlights: [
        `${stats.activeUsers}/${stats.totalUsers || 0} users are currently active`,
        `${stats.totalBranches} branch records available for attendance rollout`,
        stats.totalUsers ? 'Attendance risk proxy uses user status until attendance events are connected' : 'Connect employee attendance events for deeper shift insights'
      ],
      metrics: stats,
      dataSources
    }
  }

  if (moduleName === 'AI Attrition Prediction') {
    const riskRate = pct(stats.riskyUsers + stats.suspendedCompanies, Math.max(stats.totalUsers + stats.totalCompanies, 1))
    const score = Math.round(clamp(100 - riskRate))
    return {
      module: moduleName,
      score,
      trend: riskRate > 15 ? '+8%' : '+2%',
      confidence: stats.totalUsers ? 76 : 55,
      highlights: [
        `${stats.riskyUsers} inactive/suspended/locked users detected`,
        `${stats.suspendedCompanies} companies are suspended or expired`,
        riskRate > 15 ? 'Attrition risk needs HR review' : 'Attrition risk is currently controlled'
      ],
      metrics: { ...stats, riskRate },
      dataSources
    }
  }

  if (moduleName === 'AI Payroll Analytics') {
    const score = Math.round(clamp((paymentSuccessRate * 0.7) + (activeCompanyRate * 0.3)))
    return {
      module: moduleName,
      score,
      trend: stats.revenueTrend,
      confidence: stats.totalPayments ? 78 : 52,
      highlights: [
        `30-day completed payment value: ${Math.round(stats.revenue30d)}`,
        `${stats.failedPayments} failed/refunded payment records found`,
        stats.paymentSuccessRate >= 85 ? 'Payroll and billing anomaly pressure is low' : 'Review failed payments and payroll exception flows'
      ],
      metrics: stats,
      dataSources
    }
  }

  if (moduleName === 'AI Usage Analytics') {
    const limit = Math.max(Number(settings.dailyUsageLimit || DEFAULT_AI_SETTINGS.dailyUsageLimit), 1)
    const usagePressure = Math.min(Math.round((stats.usage30d / (limit * 30)) * 100), 100)
    const score = Math.round(clamp(100 - usagePressure + Math.min(stats.enabledAutomationRules * 2, 10)))
    return {
      module: moduleName,
      score,
      trend: stats.usageTrend,
      confidence: stats.usage30d ? 82 : 60,
      highlights: [
        `${stats.usage30d} AI usage events logged in the last 30 days`,
        `${stats.enabledAutomationRules}/${stats.automationRules} automation rules enabled`,
        usagePressure > 80 ? 'AI usage is near configured limits' : 'AI usage is within configured limits'
      ],
      metrics: { ...stats, usagePressure },
      dataSources
    }
  }

  if (moduleName === 'AI Fraud Detection') {
    const sensitivityWeight = settings.fraudSensitivity === 'high' ? 1.25 : settings.fraudSensitivity === 'low' ? 0.75 : 1
    const riskPressure = clamp(((stats.failedPayments * 8) + (stats.suspendedCompanies * 5) + (stats.failedAIUsage30d * 3)) * sensitivityWeight, 0, 100)
    const score = Math.round(clamp(100 - riskPressure))
    return {
      module: moduleName,
      score,
      trend: riskPressure > 30 ? '+12%' : '+1%',
      confidence: stats.totalPayments || stats.totalCompanies ? 74 : 50,
      highlights: [
        `${stats.failedPayments} failed/refunded payments contribute to fraud risk`,
        `${stats.suspendedCompanies} suspended/expired company records found`,
        riskPressure > 30 ? 'Run manual review for high-risk transactions' : 'No critical fraud pattern from current platform data'
      ],
      metrics: { ...stats, riskPressure },
      dataSources
    }
  }

  const score = Math.round(clamp((activeCompanyRate * 0.35) + (paymentSuccessRate * 0.3) + (activeUserRate * 0.2) + (storageScore * 0.15)))
  return {
    module: 'AI Dashboard',
    score,
    trend: stats.revenueTrend,
    confidence: stats.totalCompanies ? 80 : 55,
    highlights: [
      `${stats.activeCompanies}/${stats.totalCompanies || 0} companies are active`,
      `30-day revenue trend is ${stats.revenueTrend}`,
      `${stats.usage30d} AI usage events recorded in the last 30 days`
    ],
    metrics: stats,
    dataSources
  }
}

export const getAISettings = async () => {
  const setting = await ensureAISettingsDocument()
  await ensureDefaultAutomationRules()
  return {
    data: {
      id: toId(setting._id),
      value: normalizeSettings(setting.settings || {}),
      modules: {
        insights: AI_INSIGHT_MODULES,
        automation: AI_AUTOMATION_MODULES,
        risk: AI_RISK_MODULES,
        all: AI_ALL_MODULES
      },
      updatedAt: setting.updatedAt,
      updatedByName: setting.updatedByName
    }
  }
}

export const updateAISettings = async (payload = {}, actor = {}, requestMeta = {}) => {
  const setting = await ensureAISettingsDocument()
  const previous = normalizeSettings(setting.settings || {})
  const next = normalizeSettings(payload.value || payload.settings || payload)
  setting.settings = next
  setting.updatedBy = actor.userId || null
  setting.updatedByName = getActorName(actor)
  setting.markModified('settings')
  await setting.save()

  await createAuditLog({
    actor,
    requestMeta,
    category: 'Configuration Changes',
    module: 'AI Center',
    action: 'AI_SETTINGS_UPDATED',
    description: 'AI Center settings were updated.',
    targetType: 'ai_settings',
    targetId: toId(setting._id),
    before: previous,
    after: next,
    severity: 'medium'
  })

  return {
    data: {
      id: toId(setting._id),
      value: next,
      updatedAt: setting.updatedAt,
      updatedByName: setting.updatedByName
    },
    message: 'AI settings saved successfully'
  }
}

export const getAIInsights = async (moduleName = 'AI Dashboard', actor = {}, requestMeta = {}) => {
  const selectedModule = AI_ALL_MODULES.includes(moduleName) ? moduleName : 'AI Dashboard'
  const setting = await ensureAISettingsDocument()
  const settings = normalizeSettings(setting.settings || {})
  const stats = await collectPlatformStats()
  const insightData = buildInsightFromStats(selectedModule, stats, settings)
  const insight = await AIInsight.create({
    ...insightData,
    generatedBy: actor.userId || null,
    generatedByName: getActorName(actor),
    generatedAt: new Date()
  })

  const usageLog = await createUsageLogRecord({
    module: selectedModule,
    action: AI_RISK_MODULES.includes(selectedModule) ? 'RUN_RISK_SCAN' : 'GENERATE_INSIGHT',
    metadata: { insightId: toId(insight._id) }
  }, actor)

  await createAuditLog({
    actor,
    requestMeta,
    category: 'AI Logs',
    module: 'AI Center',
    action: 'AI_INSIGHT_GENERATED',
    description: `${selectedModule} insight generated.`,
    targetType: 'ai_insight',
    targetId: toId(insight._id),
    after: { module: selectedModule, score: insight.score, usageLogId: toId(usageLog._id) },
    severity: AI_RISK_MODULES.includes(selectedModule) ? 'medium' : 'low'
  })

  return {
    data: toInsightPayload(insight),
    message: `${selectedModule} generated successfully`
  }
}

export const listAIUsageLogs = async (query = {}) => {
  const limit = Math.min(Math.max(Number(query.limit) || 100, 1), 500)
  const page = Math.max(Number(query.page) || 1, 1)
  const moduleName = String(query.module || 'all').trim()
  const filter = {}
  if (moduleName && moduleName !== 'all') filter.module = moduleName

  const [items, total] = await Promise.all([
    AIUsageLog.find(filter).sort({ dateTime: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AIUsageLog.countDocuments(filter)
  ])

  return {
    items: items.map(toUsageLogPayload),
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1)
  }
}

export const createAIUsageLog = async (payload = {}, actor = {}, requestMeta = {}) => {
  const log = await createUsageLogRecord(payload, actor)
  await createAuditLog({
    actor,
    requestMeta,
    category: 'AI Logs',
    module: 'AI Center',
    action: 'AI_USAGE_LOGGED',
    description: `${log.module} usage was logged.`,
    targetType: 'ai_usage_log',
    targetId: toId(log._id),
    after: { module: log.module, action: log.action, usageCount: log.usageCount },
    severity: 'low'
  })

  return {
    data: toUsageLogPayload(log),
    message: `${log.module} usage logged successfully`
  }
}

export const listAutomationRules = async () => {
  await ensureDefaultAutomationRules()
  const items = await AIAutomationRule.find({}).sort({ createdAt: -1 }).lean()
  return { items: items.map(toRulePayload) }
}

export const createAutomationRule = async (payload = {}, actor = {}, requestMeta = {}) => {
  const name = String(payload.name || '').trim()
  const trigger = String(payload.trigger || '').trim()
  const action = String(payload.action || '').trim()
  if (!name || !trigger || !action) {
    throw Object.assign(new Error('Name, trigger, and action are required'), { statusCode: 400 })
  }

  const rule = await AIAutomationRule.create({
    name,
    module: AI_ALL_MODULES.includes(payload.module) ? payload.module : 'AI Automation Rules',
    trigger,
    action,
    enabled: payload.enabled === undefined ? true : Boolean(payload.enabled),
    createdBy: actor.userId || null,
    updatedBy: actor.userId || null
  })

  await createAuditLog({
    actor,
    requestMeta,
    category: 'AI Logs',
    module: 'AI Center',
    action: 'AI_AUTOMATION_RULE_CREATED',
    description: `Automation rule ${rule.name} was created.`,
    targetType: 'ai_automation_rule',
    targetId: toId(rule._id),
    after: toRulePayload(rule),
    severity: 'medium'
  })

  return {
    data: toRulePayload(rule),
    message: 'Automation rule created successfully'
  }
}

export const updateAutomationRule = async (id, payload = {}, actor = {}, requestMeta = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Object.assign(new Error('Invalid automation rule id'), { statusCode: 400 })
  }
  const rule = await AIAutomationRule.findById(id)
  if (!rule) {
    throw Object.assign(new Error('Automation rule not found'), { statusCode: 404 })
  }

  const before = toRulePayload(rule)
  if (payload.name !== undefined) rule.name = String(payload.name || '').trim()
  if (payload.module !== undefined) rule.module = AI_ALL_MODULES.includes(payload.module) ? payload.module : rule.module
  if (payload.trigger !== undefined) rule.trigger = String(payload.trigger || '').trim()
  if (payload.action !== undefined) rule.action = String(payload.action || '').trim()
  if (payload.enabled !== undefined) rule.enabled = Boolean(payload.enabled)
  rule.updatedBy = actor.userId || null
  await rule.save()

  await createAuditLog({
    actor,
    requestMeta,
    category: 'AI Logs',
    module: 'AI Center',
    action: 'AI_AUTOMATION_RULE_UPDATED',
    description: `Automation rule ${rule.name} was updated.`,
    targetType: 'ai_automation_rule',
    targetId: toId(rule._id),
    before,
    after: toRulePayload(rule),
    severity: 'medium'
  })

  return {
    data: toRulePayload(rule),
    message: 'Automation rule updated successfully'
  }
}
