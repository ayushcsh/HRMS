import mongoose from 'mongoose'
import { Admin } from '../../models/admin.model.js'
import { AIUsageLog } from '../../models/aiUsageLog.model.js'
import { AuditLog } from '../../models/auditLog.model.js'
import { BackupJob } from '../../models/backupJob.model.js'
import { Company } from '../../models/company.model.js'
import { Invoice } from '../../models/invoice.model.js'
import { Payment } from '../../models/payment.model.js'
import { ReportJob } from '../../models/reportJob.model.js'
import { RevenueAnalyticsRecord } from '../../models/revenueAnalytics.model.js'
import { SecuritySetting } from '../../models/securitySetting.model.js'
import { Subscription } from '../../models/subscription.model.js'
import { User } from '../../models/user.model.js'
import { createAuditLog } from '../audit-security/auditSecurity.service.js'
import { syncRevenueAnalyticsSafely } from '../revenue-analytics/revenueAnalytics.service.js'

export const REPORT_GROUPS = {
  'Business Reports': ['Tenant Reports', 'Revenue Reports', 'Subscription Reports', 'Billing Reports'],
  'Ops Reports': ['User Reports', 'Support Reports', 'Storage Reports'],
  'Security & Platform': ['Security Reports', 'Login Reports', 'API Usage Reports', 'System Health Reports', 'Audit Reports']
}

export const REPORT_FORMATS = ['csv', 'json']

const REPORT_TYPES = Object.values(REPORT_GROUPS).flat()
const REPORT_TYPE_TO_GROUP = Object.entries(REPORT_GROUPS).reduce((acc, [group, types]) => {
  types.forEach((type) => acc.set(type.toLowerCase(), group))
  return acc
}, new Map())

const MIME_BY_FORMAT = {
  csv: 'text/csv; charset=utf-8',
  json: 'application/json; charset=utf-8'
}

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
}

const toId = (value) => String(value || '')
const createHttpError = (statusCode, message) => Object.assign(new Error(message), { statusCode })
const normalizeString = (value, fallback = '') => String(value ?? fallback).trim()
const actorName = (actor = {}) => actor.actorName || actor.name || 'Super Admin'

const normalizeReportType = (value) => {
  const normalized = normalizeString(value).toLowerCase()
  const reportType = REPORT_TYPES.find((type) => type.toLowerCase() === normalized)
  if (!reportType) throw createHttpError(400, 'Invalid report type')
  return reportType
}

const getReportGroup = (reportType) => REPORT_TYPE_TO_GROUP.get(String(reportType || '').toLowerCase()) || 'Business Reports'

const normalizeGroup = (value) => {
  const normalized = normalizeString(value).toLowerCase()
  return Object.keys(REPORT_GROUPS).find((group) => group.toLowerCase() === normalized) || ''
}

const normalizeFormat = (value) => {
  const format = normalizeString(value, 'csv').toLowerCase()
  if (!REPORT_FORMATS.includes(format)) throw createHttpError(400, 'Format must be csv or json')
  return format
}

const parseDate = (value, fallback) => {
  const date = new Date(value || fallback)
  if (Number.isNaN(date.getTime())) throw createHttpError(400, 'Invalid date range')
  return date
}

const normalizeDateRange = (payload = {}) => {
  const now = new Date()
  const defaultFrom = new Date(now)
  defaultFrom.setDate(now.getDate() - 30)

  const fromDate = parseDate(payload.fromDate, defaultFrom)
  fromDate.setHours(0, 0, 0, 0)

  const toDate = parseDate(payload.toDate, now)
  toDate.setHours(23, 59, 59, 999)

  if (fromDate > toDate) throw createHttpError(400, 'From Date cannot be after To Date')
  return { fromDate, toDate }
}

const dateOnly = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

const dateTime = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

const numberValue = (value) => Number(Number(value || 0).toFixed(2))

const dateFilter = (field, fromDate, toDate) => ({ [field]: { $gte: fromDate, $lte: toDate } })

const csvCell = (value) => {
  if (value === null || value === undefined) return ''
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const rowsToCsv = (rows = []) => {
  if (!rows.length) return 'message\nNo records found for selected filters\n'
  const columns = Object.keys(rows[0])
  const lines = [
    columns.map(csvCell).join(','),
    ...rows.map((row) => columns.map((key) => csvCell(row[key])).join(','))
  ]
  return `${lines.join('\n')}\n`
}

const makeSafeSlug = (value = '') => normalizeString(value, 'report')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')

const makeFileName = ({ reportType, fromDate, toDate, format }) => {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  return `${makeSafeSlug(reportType)}-${dateOnly(fromDate)}-to-${dateOnly(toDate)}-${stamp}.${format}`
}

const toReportPayload = (job) => ({
  id: toId(job._id),
  _id: toId(job._id),
  reportType: job.reportType,
  group: job.group,
  fromDate: job.fromDate,
  toDate: job.toDate,
  format: job.format,
  status: job.status,
  resultSummary: job.resultSummary,
  rowCount: job.rowCount,
  fileName: job.fileName,
  fileSize: job.fileSize,
  generatedByName: job.generatedByName,
  dateTime: job.dateTime || job.createdAt,
  downloadUrl: `/super-admin/reports/download/${toId(job._id)}`
})

const getPlanName = (subscription = {}) => {
  if (subscription.customPlan && typeof subscription.customPlan === 'object') return subscription.customPlan.name || 'Custom'
  if (subscription.plan && typeof subscription.plan === 'object') return subscription.plan.name || 'Plan'
  if (subscription.company && typeof subscription.company === 'object') return subscription.company.plan || 'Unassigned'
  return 'Unassigned'
}

const buildTenantReport = async ({ fromDate, toDate }) => {
  const companies = await Company.find(dateFilter('createdAt', fromDate, toDate)).sort({ createdAt: -1 }).lean()
  const rows = companies.map((company) => ({
    companyCode: company.companyCode,
    companyName: company.companyName,
    industry: company.industry,
    email: company.email,
    phone: company.phone,
    plan: company.plan,
    status: company.status,
    tenantStatus: company.tenantStatus,
    city: company.city,
    country: company.country,
    employeeLimit: company.employeeLimit,
    storageLimitGb: company.storageLimit,
    branchCount: company.branches?.length || 0,
    createdAt: dateTime(company.createdAt)
  }))

  return {
    rows,
    summary: `${rows.length} tenant companies exported`
  }
}

const buildRevenueReport = async ({ fromDate, toDate }) => {
  await syncRevenueAnalyticsSafely()
  const payments = await Payment.find(dateFilter('transactionDate', fromDate, toDate))
    .populate('company')
    .populate('invoice')
    .sort({ transactionDate: -1 })
    .lean()

  const rows = payments.map((payment) => ({
    transactionDate: dateTime(payment.transactionDate || payment.createdAt),
    companyName: payment.company?.companyName || '',
    invoiceNumber: payment.invoice?.invoiceNumber || '',
    transactionRef: payment.transactionRef || '',
    method: payment.method,
    status: payment.status,
    amount: numberValue(payment.amount),
    currency: payment.company?.currency || 'INR'
  }))
  const total = payments
    .filter((payment) => ['completed', 'paid', 'success'].includes(String(payment.status || '').toLowerCase()))
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)

  return {
    rows,
    summary: `INR ${numberValue(total)} revenue across ${rows.length} payments`
  }
}

const buildSubscriptionReport = async ({ fromDate, toDate }) => {
  const subscriptions = await Subscription.find(dateFilter('createdAt', fromDate, toDate))
    .populate('company')
    .populate('plan')
    .populate('customPlan')
    .sort({ createdAt: -1 })
    .lean()

  const rows = subscriptions.map((subscription) => ({
    companyName: subscription.company?.companyName || '',
    planName: getPlanName(subscription),
    planSource: subscription.planSource,
    billingCycle: subscription.billingCycle,
    status: subscription.status,
    autoRenewal: subscription.autoRenewal ? 'yes' : 'no',
    monthlyPrice: numberValue(subscription.customPlan?.monthlyPrice ?? subscription.plan?.monthlyPrice ?? 0),
    yearlyPrice: numberValue(subscription.customPlan?.yearlyPrice ?? subscription.plan?.yearlyPrice ?? 0),
    startDate: dateOnly(subscription.startDate),
    endDate: dateOnly(subscription.endDate),
    createdAt: dateTime(subscription.createdAt)
  }))

  const active = rows.filter((row) => row.status === 'active').length
  return {
    rows,
    summary: `${active} active subscriptions out of ${rows.length} generated records`
  }
}

const buildBillingReport = async ({ fromDate, toDate }) => {
  const invoices = await Invoice.find(dateFilter('createdAt', fromDate, toDate))
    .populate('company')
    .populate({ path: 'subscription', populate: ['plan', 'customPlan'] })
    .sort({ createdAt: -1 })
    .lean()

  const rows = invoices.map((invoice) => ({
    invoiceNumber: invoice.invoiceNumber,
    companyName: invoice.company?.companyName || '',
    planName: getPlanName(invoice.subscription || {}),
    amount: numberValue(invoice.amount),
    currency: invoice.company?.currency || 'INR',
    dueDate: dateOnly(invoice.dueDate),
    status: invoice.status,
    couponCode: invoice.couponCode,
    createdAt: dateTime(invoice.createdAt)
  }))
  const paid = rows.filter((row) => row.status === 'paid').length
  const pending = rows.filter((row) => row.status === 'pending').length

  return {
    rows,
    summary: `${paid} paid invoices, ${pending} pending invoices`
  }
}

const buildUserReport = async ({ fromDate, toDate }) => {
  const users = await User.find(dateFilter('createdAt', fromDate, toDate))
    .select('-passwordHash')
    .populate('companyId')
    .sort({ createdAt: -1 })
    .lean()

  const rows = users.map((user) => ({
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    companyName: user.companyId?.companyName || '',
    department: user.department,
    designation: user.designation,
    lastLogin: dateTime(user.lastLogin),
    createdAt: dateTime(user.createdAt)
  }))

  return {
    rows,
    summary: `${rows.length} users exported`
  }
}

const buildSupportReport = async ({ fromDate, toDate }) => {
  const logs = await AuditLog.find({
    ...dateFilter('dateTime', fromDate, toDate),
    $or: [
      { module: { $regex: 'support', $options: 'i' } },
      { category: { $regex: 'support', $options: 'i' } },
      { description: { $regex: 'support', $options: 'i' } }
    ]
  }).sort({ dateTime: -1 }).limit(1000).lean()

  const rows = logs.map((log) => ({
    dateTime: dateTime(log.dateTime),
    actorName: log.actorName,
    module: log.module,
    action: log.action,
    status: log.status,
    severity: log.severity,
    description: log.description
  }))

  return {
    rows,
    summary: `${rows.length} support-related audit records exported`
  }
}

const buildStorageReport = async () => {
  const companies = await Company.find({}).sort({ companyName: 1 }).lean()
  const rows = companies.map((company) => {
    const used = Number(company.storageUsage?.usedStorage || 0)
    const limit = Number(company.storageLimit || 0)
    const usagePercent = limit ? (used / limit) * 100 : 0
    return {
      companyName: company.companyName,
      plan: company.plan,
      status: company.status,
      usedStorageGb: numberValue(used),
      storageLimitGb: numberValue(limit),
      usagePercent: numberValue(usagePercent),
      documentsCount: Number(company.storageUsage?.documentsCount || 0),
      backupSizeGb: numberValue(company.storageUsage?.backupSize || 0)
    }
  })

  return {
    rows,
    summary: `${rows.length} company storage records exported`
  }
}

const buildAuditRows = (logs = []) => logs.map((log) => ({
  dateTime: dateTime(log.dateTime),
  category: log.category,
  module: log.module,
  action: log.action,
  actorName: log.actorName,
  actorEmail: log.actorEmail,
  actorRole: log.actorRole,
  status: log.status,
  severity: log.severity,
  ipAddress: log.ipAddress,
  description: log.description
}))

const buildSecurityReport = async ({ fromDate, toDate }) => {
  const logs = await AuditLog.find({
    ...dateFilter('dateTime', fromDate, toDate),
    $or: [
      { category: { $in: ['Security Logs', 'IP Tracking', 'Device Logs', 'Database Security', 'Permission Changes'] } },
      { severity: { $in: ['high', 'critical'] } }
    ]
  }).sort({ dateTime: -1 }).limit(1000).lean()

  return {
    rows: buildAuditRows(logs),
    summary: `${logs.length} security records exported`
  }
}

const buildLoginReport = async ({ fromDate, toDate }) => {
  const logs = await AuditLog.find({
    ...dateFilter('dateTime', fromDate, toDate),
    $or: [
      { category: 'Login Logs' },
      { action: { $regex: 'login', $options: 'i' } }
    ]
  }).sort({ dateTime: -1 }).limit(1000).lean()

  const adminLastLogins = await Admin.find({
    lastLogin: { $gte: fromDate, $lte: toDate }
  }).sort({ lastLogin: -1 }).lean()

  const rows = [
    ...buildAuditRows(logs),
    ...adminLastLogins.map((admin) => ({
      dateTime: dateTime(admin.lastLogin),
      category: 'Login Logs',
      module: 'Admin Management',
      action: 'LAST_LOGIN',
      actorName: admin.name,
      actorEmail: admin.email,
      actorRole: admin.role,
      status: admin.status,
      severity: 'low',
      ipAddress: '',
      description: 'Last login captured from admin profile'
    }))
  ]

  return {
    rows,
    summary: `${rows.length} login records exported`
  }
}

const buildApiUsageReport = async ({ fromDate, toDate }) => {
  const [apiLogs, aiUsageLogs] = await Promise.all([
    AuditLog.find({
      ...dateFilter('dateTime', fromDate, toDate),
      $or: [
        { category: 'API Logs' },
        { module: { $regex: 'api', $options: 'i' } },
        { action: { $regex: 'api', $options: 'i' } }
      ]
    }).sort({ dateTime: -1 }).limit(1000).lean(),
    AIUsageLog.find(dateFilter('dateTime', fromDate, toDate)).sort({ dateTime: -1 }).limit(1000).lean()
  ])

  const rows = [
    ...apiLogs.map((log) => ({
      dateTime: dateTime(log.dateTime),
      source: 'audit',
      module: log.module,
      action: log.action,
      actor: log.actorName,
      status: log.status,
      usageCount: 1,
      tokensUsed: 0,
      costEstimate: 0
    })),
    ...aiUsageLogs.map((log) => ({
      dateTime: dateTime(log.dateTime),
      source: 'ai_usage',
      module: log.module,
      action: log.action,
      actor: log.actor,
      status: log.status,
      usageCount: log.usageCount,
      tokensUsed: log.tokensUsed,
      costEstimate: numberValue(log.costEstimate)
    }))
  ]

  return {
    rows,
    summary: `${rows.length} API and AI usage records exported`
  }
}

const buildSystemHealthReport = async () => {
  const db = mongoose.connection.db
  let collectionCount = 0
  let totalDocuments = 0

  if (db) {
    const collections = await db.listCollections().toArray()
    collectionCount = collections.length
    const counts = await Promise.all(collections.map((item) => db.collection(item.name).countDocuments()))
    totalDocuments = counts.reduce((sum, count) => sum + count, 0)
  }

  const [
    companyCount,
    activeCompanyCount,
    userCount,
    auditCount,
    latestBackup,
    latestSecuritySetting,
    latestRevenueMetric
  ] = await Promise.all([
    Company.countDocuments(),
    Company.countDocuments({ status: 'active' }),
    User.countDocuments(),
    AuditLog.countDocuments(),
    BackupJob.findOne({}).sort({ dateTime: -1 }).lean(),
    SecuritySetting.findOne({ scope: 'platform' }).sort({ updatedAt: -1 }).lean(),
    RevenueAnalyticsRecord.findOne({}).sort({ sourceUpdatedAt: -1, updatedAt: -1 }).lean()
  ])

  const rows = [
    { metric: 'MongoDB connection', value: READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown', detail: mongoose.connection.name || '' },
    { metric: 'MongoDB collections', value: collectionCount, detail: `${totalDocuments} total documents` },
    { metric: 'Companies', value: companyCount, detail: `${activeCompanyCount} active companies` },
    { metric: 'Users', value: userCount, detail: 'Total platform users' },
    { metric: 'Audit logs', value: auditCount, detail: 'Total audit records' },
    { metric: 'Latest backup', value: latestBackup?.status || 'not available', detail: latestBackup ? dateTime(latestBackup.dateTime || latestBackup.createdAt) : '' },
    { metric: 'Security settings', value: latestSecuritySetting ? 'configured' : 'not configured', detail: latestSecuritySetting ? dateTime(latestSecuritySetting.updatedAt) : '' },
    { metric: 'Revenue analytics', value: latestRevenueMetric ? 'available' : 'not available', detail: latestRevenueMetric ? dateTime(latestRevenueMetric.sourceUpdatedAt || latestRevenueMetric.updatedAt) : '' }
  ]

  return {
    rows,
    summary: `${rows.length} system health metrics exported`
  }
}

const buildAuditReport = async ({ fromDate, toDate }) => {
  const logs = await AuditLog.find(dateFilter('dateTime', fromDate, toDate)).sort({ dateTime: -1 }).limit(2000).lean()
  return {
    rows: buildAuditRows(logs),
    summary: `${logs.length} audit records exported`
  }
}

const buildReportData = async ({ reportType, fromDate, toDate }) => {
  switch (reportType) {
    case 'Tenant Reports':
      return buildTenantReport({ fromDate, toDate })
    case 'Revenue Reports':
      return buildRevenueReport({ fromDate, toDate })
    case 'Subscription Reports':
      return buildSubscriptionReport({ fromDate, toDate })
    case 'Billing Reports':
      return buildBillingReport({ fromDate, toDate })
    case 'User Reports':
      return buildUserReport({ fromDate, toDate })
    case 'Support Reports':
      return buildSupportReport({ fromDate, toDate })
    case 'Storage Reports':
      return buildStorageReport({ fromDate, toDate })
    case 'Security Reports':
      return buildSecurityReport({ fromDate, toDate })
    case 'Login Reports':
      return buildLoginReport({ fromDate, toDate })
    case 'API Usage Reports':
      return buildApiUsageReport({ fromDate, toDate })
    case 'System Health Reports':
      return buildSystemHealthReport({ fromDate, toDate })
    case 'Audit Reports':
      return buildAuditReport({ fromDate, toDate })
    default:
      throw createHttpError(400, 'Invalid report type')
  }
}

const buildFileContent = ({ format, reportType, group, fromDate, toDate, rows }) => {
  if (format === 'json') {
    return JSON.stringify({
      reportType,
      group,
      fromDate: dateOnly(fromDate),
      toDate: dateOnly(toDate),
      generatedAt: new Date().toISOString(),
      rowCount: rows.length,
      rows
    }, null, 2)
  }

  return rowsToCsv(rows)
}

export const listReports = async (query = {}) => {
  const page = Math.max(Number(query.page) || 1, 1)
  const limit = Math.min(Math.max(Number(query.limit) || 100, 1), 500)
  const filter = {}
  const group = normalizeGroup(query.group)

  if (group) filter.group = group
  if (query.reportType && query.reportType !== 'all') filter.reportType = normalizeReportType(query.reportType)

  const [items, total] = await Promise.all([
    ReportJob.find(filter).sort({ dateTime: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ReportJob.countDocuments(filter)
  ])

  return {
    items: items.map(toReportPayload),
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1),
    reportGroups: REPORT_GROUPS,
    formats: REPORT_FORMATS
  }
}

export const generateReport = async (payload = {}, actor = {}, requestMeta = {}) => {
  const reportType = normalizeReportType(payload.reportType)
  const group = getReportGroup(reportType)
  const format = normalizeFormat(payload.format)
  const { fromDate, toDate } = normalizeDateRange(payload)
  const startedAt = new Date()

  const { rows, summary } = await buildReportData({ reportType, fromDate, toDate })
  const fileContent = buildFileContent({ format, reportType, group, fromDate, toDate, rows })
  const fileName = makeFileName({ reportType, fromDate, toDate, format })
  const mimeType = MIME_BY_FORMAT[format]
  const fileSize = Buffer.byteLength(fileContent, 'utf8')

  const job = await ReportJob.create({
    reportType,
    group,
    fromDate,
    toDate,
    format,
    status: 'success',
    resultSummary: summary,
    rowCount: rows.length,
    fileName,
    mimeType,
    fileSize,
    fileContent,
    criteria: {
      reportType,
      group,
      format,
      fromDate: dateOnly(fromDate),
      toDate: dateOnly(toDate)
    },
    generatedBy: actor.userId || null,
    generatedByName: actorName(actor),
    dateTime: new Date()
  })

  await createAuditLog({
    actor,
    requestMeta,
    category: 'Export Logs',
    module: 'Reports',
    action: 'REPORT_GENERATED',
    description: `${reportType} generated as ${format.toUpperCase()} with ${rows.length} rows.`,
    targetType: 'report_job',
    targetId: toId(job._id),
    after: {
      reportType,
      group,
      format,
      rowCount: rows.length,
      fileName,
      startedAt,
      completedAt: job.dateTime
    },
    severity: 'medium'
  })

  return {
    data: toReportPayload(job),
    message: `${format.toUpperCase()} report generated successfully`
  }
}

export const getReportDownloadFile = async (jobId = '', actor = {}, requestMeta = {}) => {
  if (!mongoose.Types.ObjectId.isValid(jobId)) throw createHttpError(400, 'Invalid report id')

  const job = await ReportJob.findById(jobId).lean()
  if (!job) throw createHttpError(404, 'Report not found')
  if (job.status !== 'success') throw createHttpError(409, 'Report is not available for download')
  if (!job.fileContent) throw createHttpError(404, 'Report file content was not found')

  const buffer = Buffer.from(job.fileContent, 'utf8')

  await createAuditLog({
    actor,
    requestMeta,
    category: 'Export Logs',
    module: 'Reports',
    action: 'REPORT_DOWNLOADED',
    description: `${job.reportType} downloaded as ${String(job.format || '').toUpperCase()}.`,
    targetType: 'report_job',
    targetId: toId(job._id),
    after: {
      reportType: job.reportType,
      format: job.format,
      fileName: job.fileName,
      fileSize: buffer.length
    },
    severity: 'medium'
  })

  return {
    buffer,
    fileName: job.fileName || `report.${job.format || 'csv'}`,
    mimeType: job.mimeType || MIME_BY_FORMAT[job.format] || 'application/octet-stream',
    fileSize: buffer.length
  }
}
