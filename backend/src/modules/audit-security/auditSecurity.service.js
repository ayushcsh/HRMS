import mongoose from 'mongoose'
import { AuditLog } from '../../models/auditLog.model.js'
import { SecuritySetting } from '../../models/securitySetting.model.js'

export const LOG_CATEGORIES = [
  'Login Logs',
  'User Activity Logs',
  'Company Activity Logs',
  'Admin Activity Logs',
  'API Logs',
  'Security Logs',
  'Configuration Changes',
  'Permission Changes',
  'Billing Logs',
  'IP Tracking',
  'Device Logs',
  'Export Logs',
  'Database Security'
]

export const SETTINGS_GROUPS = [
  {
    title: 'Password Policies',
    description: 'Set password strength and expiry requirements.',
    key: 'Password Policies'
  },
  {
    title: 'Two-Factor Authentication',
    description: 'Control 2FA enforcement and trusted device policy.',
    key: 'Two-Factor Authentication'
  },
  {
    title: 'SSO Settings',
    description: 'Configure single sign-on provider metadata and callback URL.',
    key: 'SSO Settings'
  },
  {
    title: 'OAuth Settings',
    description: 'Manage OAuth client and token lifecycle preferences.',
    key: 'OAuth Settings'
  },
  {
    title: 'IP Whitelisting',
    description: 'Allow or restrict access by IP range.',
    key: 'IP Whitelisting'
  },
  {
    title: 'Session Timeout',
    description: 'Define idle and absolute session expiry behavior.',
    key: 'Session Timeout'
  },
  {
    title: 'Captcha Settings',
    description: 'Reduce bot traffic by enabling challenge verification.',
    key: 'Captcha Settings'
  },
  {
    title: 'Token Expiry Settings',
    description: 'Tune access and refresh token validity.',
    key: 'Token Expiry Settings'
  },
  {
    title: 'Threat Monitoring',
    description: 'Set thresholds for brute force and lockout alerts.',
    key: 'Threat Monitoring'
  },
  {
    title: 'Database Security',
    description: 'Track database connection visibility, backups, and Atlas audit posture.',
    key: 'Database Security'
  }
]

export const DEFAULT_SECURITY_SETTINGS = {
  'Password Policies': {
    minLength: 10,
    requireUppercase: true,
    requireNumeric: true,
    requireSymbol: true,
    expiryDays: 90,
    preventPasswordReuse: 5
  },
  'Two-Factor Authentication': {
    mode: 'optional',
    backupCodes: true,
    trustedDeviceDays: 15,
    requireForSuperAdmins: true
  },
  'SSO Settings': {
    enabled: false,
    provider: 'Azure AD',
    entityId: 'hrms-super-admin',
    callbackUrl: 'https://hrms.example.com/auth/sso/callback'
  },
  'OAuth Settings': {
    enabled: true,
    clientId: 'hrms-client-web',
    tokenTTLMinutes: 60,
    refreshTokenDays: 30,
    rotateOnUse: true
  },
  'IP Whitelisting': {
    enabled: true,
    ranges: '122.161.44.0/24\n49.36.10.0/24',
    enforceForAdmins: true
  },
  'Session Timeout': {
    idleTimeoutMinutes: 30,
    absoluteTimeoutHours: 10,
    forceLogoutOnPasswordChange: true
  },
  'Captcha Settings': {
    enabled: true,
    provider: 'reCAPTCHA v3',
    threshold: 0.5
  },
  'Token Expiry Settings': {
    accessTokenMinutes: 30,
    refreshTokenDays: 14,
    rotateOnUse: true
  },
  'Threat Monitoring': {
    bruteForceLimit: 5,
    lockoutMinutes: 30,
    notifyOnCritical: true
  },
  'Database Security': {
    connectionHealthCheckEnabled: true,
    showConnectionStatusToSuperAdmin: true,
    atlasAuditExpected: false,
    restrictDatabaseUserPrivileges: true,
    backupVerificationRequired: true,
    lastBackupAt: '',
    notes: 'Use least-privilege Atlas DB users and IP access list entries for production.'
  }
}

const GROUP_KEYS = new Set(SETTINGS_GROUPS.map((group) => group.key))

const normalizeNumber = (value, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) => {
  const next = Number(value)
  if (!Number.isFinite(next)) return fallback
  return Math.min(max, Math.max(min, next))
}

const normalizeBoolean = (value, fallback) => {
  if (typeof value === 'boolean') return value
  if (value === 'true') return true
  if (value === 'false') return false
  return Boolean(fallback)
}

const normalizeString = (value, fallback = '') => {
  if (value === undefined || value === null) return fallback
  return String(value)
}

const sanitizeGroupSettings = (groupName, input = {}) => {
  const source = input && typeof input === 'object' ? input : {}
  const defaults = DEFAULT_SECURITY_SETTINGS[groupName] || {}

  switch (groupName) {
    case 'Password Policies':
      return {
        minLength: normalizeNumber(source.minLength, defaults.minLength, { min: 6, max: 128 }),
        requireUppercase: normalizeBoolean(source.requireUppercase, defaults.requireUppercase),
        requireNumeric: normalizeBoolean(source.requireNumeric, defaults.requireNumeric),
        requireSymbol: normalizeBoolean(source.requireSymbol, defaults.requireSymbol),
        expiryDays: normalizeNumber(source.expiryDays, defaults.expiryDays, { min: 0, max: 365 }),
        preventPasswordReuse: normalizeNumber(source.preventPasswordReuse, defaults.preventPasswordReuse, { min: 0, max: 24 })
      }
    case 'Two-Factor Authentication':
      return {
        mode: ['disabled', 'optional', 'mandatory'].includes(source.mode) ? source.mode : defaults.mode,
        backupCodes: normalizeBoolean(source.backupCodes, defaults.backupCodes),
        trustedDeviceDays: normalizeNumber(source.trustedDeviceDays, defaults.trustedDeviceDays, { min: 0, max: 365 }),
        requireForSuperAdmins: normalizeBoolean(source.requireForSuperAdmins, defaults.requireForSuperAdmins)
      }
    case 'SSO Settings':
      return {
        enabled: normalizeBoolean(source.enabled, defaults.enabled),
        provider: normalizeString(source.provider, defaults.provider).trim(),
        entityId: normalizeString(source.entityId, defaults.entityId).trim(),
        callbackUrl: normalizeString(source.callbackUrl, defaults.callbackUrl).trim()
      }
    case 'OAuth Settings':
      return {
        enabled: normalizeBoolean(source.enabled, defaults.enabled),
        clientId: normalizeString(source.clientId, defaults.clientId).trim(),
        tokenTTLMinutes: normalizeNumber(source.tokenTTLMinutes, defaults.tokenTTLMinutes, { min: 5, max: 1440 }),
        refreshTokenDays: normalizeNumber(source.refreshTokenDays, defaults.refreshTokenDays, { min: 1, max: 180 }),
        rotateOnUse: normalizeBoolean(source.rotateOnUse, defaults.rotateOnUse)
      }
    case 'IP Whitelisting':
      return {
        enabled: normalizeBoolean(source.enabled, defaults.enabled),
        ranges: normalizeString(source.ranges, defaults.ranges).trim(),
        enforceForAdmins: normalizeBoolean(source.enforceForAdmins, defaults.enforceForAdmins)
      }
    case 'Session Timeout':
      return {
        idleTimeoutMinutes: normalizeNumber(source.idleTimeoutMinutes, defaults.idleTimeoutMinutes, { min: 5, max: 1440 }),
        absoluteTimeoutHours: normalizeNumber(source.absoluteTimeoutHours, defaults.absoluteTimeoutHours, { min: 1, max: 168 }),
        forceLogoutOnPasswordChange: normalizeBoolean(source.forceLogoutOnPasswordChange, defaults.forceLogoutOnPasswordChange)
      }
    case 'Captcha Settings':
      return {
        enabled: normalizeBoolean(source.enabled, defaults.enabled),
        provider: normalizeString(source.provider, defaults.provider).trim(),
        threshold: normalizeNumber(source.threshold, defaults.threshold, { min: 0, max: 1 })
      }
    case 'Token Expiry Settings':
      return {
        accessTokenMinutes: normalizeNumber(source.accessTokenMinutes, defaults.accessTokenMinutes, { min: 5, max: 1440 }),
        refreshTokenDays: normalizeNumber(source.refreshTokenDays, defaults.refreshTokenDays, { min: 1, max: 180 }),
        rotateOnUse: normalizeBoolean(source.rotateOnUse, defaults.rotateOnUse)
      }
    case 'Threat Monitoring':
      return {
        bruteForceLimit: normalizeNumber(source.bruteForceLimit, defaults.bruteForceLimit, { min: 1, max: 50 }),
        lockoutMinutes: normalizeNumber(source.lockoutMinutes, defaults.lockoutMinutes, { min: 1, max: 1440 }),
        notifyOnCritical: normalizeBoolean(source.notifyOnCritical, defaults.notifyOnCritical)
      }
    case 'Database Security':
      return {
        connectionHealthCheckEnabled: normalizeBoolean(source.connectionHealthCheckEnabled, defaults.connectionHealthCheckEnabled),
        showConnectionStatusToSuperAdmin: normalizeBoolean(source.showConnectionStatusToSuperAdmin, defaults.showConnectionStatusToSuperAdmin),
        atlasAuditExpected: normalizeBoolean(source.atlasAuditExpected, defaults.atlasAuditExpected),
        restrictDatabaseUserPrivileges: normalizeBoolean(source.restrictDatabaseUserPrivileges, defaults.restrictDatabaseUserPrivileges),
        backupVerificationRequired: normalizeBoolean(source.backupVerificationRequired, defaults.backupVerificationRequired),
        lastBackupAt: normalizeString(source.lastBackupAt, defaults.lastBackupAt).trim(),
        notes: normalizeString(source.notes, defaults.notes).trim()
      }
    default:
      return {}
  }
}

const sanitizeSettingsByGroup = (settingsByGroup = {}) => SETTINGS_GROUPS.reduce((acc, group) => {
  acc[group.key] = sanitizeGroupSettings(group.key, {
    ...DEFAULT_SECURITY_SETTINGS[group.key],
    ...(settingsByGroup?.[group.key] || {})
  })
  return acc
}, {})

const getChangedFields = (before = {}, after = {}, prefix = '') => {
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})])
  return [...keys].flatMap((key) => {
    const path = prefix ? `${prefix}.${key}` : key
    const beforeValue = before?.[key]
    const afterValue = after?.[key]
    const bothObjects = beforeValue && afterValue && typeof beforeValue === 'object' && typeof afterValue === 'object'
      && !Array.isArray(beforeValue) && !Array.isArray(afterValue)

    if (bothObjects) return getChangedFields(beforeValue, afterValue, path)
    return JSON.stringify(beforeValue ?? null) === JSON.stringify(afterValue ?? null) ? [] : [path]
  })
}

const toId = (value) => String(value || '')

const getClientIp = (meta = {}) => String(meta.ip || '').split(',')[0].trim()

const getDbHost = () => {
  const uri = process.env.MONGO_URI || process.env.MONGO_URI_FALLBACK || ''
  const match = uri.match(/@([^/?]+)/) || uri.match(/^mongodb(?:\+srv)?:\/\/([^/?]+)/)
  return match?.[1] || ''
}

const getDatabaseStatus = () => {
  const readyStateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  }

  return {
    readyState: mongoose.connection.readyState,
    status: readyStateMap[mongoose.connection.readyState] || 'unknown',
    databaseName: mongoose.connection.name || '',
    host: getDbHost(),
    lastCheckedAt: new Date().toISOString()
  }
}

const toLogPayload = (log) => ({
  id: toId(log._id),
  _id: toId(log._id),
  dateTime: log.dateTime,
  category: log.category,
  actorName: log.actorName,
  actorEmail: log.actorEmail,
  actorRole: log.actorRole,
  panel: log.panel,
  module: log.module,
  action: log.action,
  targetType: log.targetType,
  targetId: log.targetId,
  description: log.description,
  ipAddress: log.ipAddress,
  device: log.userAgent,
  userAgent: log.userAgent,
  status: log.status,
  severity: log.severity,
  changedFields: log.changedFields || []
})

const ensureSettingsDocument = async () => {
  let setting = await SecuritySetting.findOne({ scope: 'platform' })
  if (!setting) {
    setting = await SecuritySetting.create({
      scope: 'platform',
      settingsByGroup: sanitizeSettingsByGroup(DEFAULT_SECURITY_SETTINGS),
      updatedByName: 'System'
    })

    await createAuditLog({
      actor: { actorName: 'System' },
      category: 'Configuration Changes',
      action: 'SECURITY_SETTINGS_INITIALIZED',
      description: 'Default security settings were created.',
      targetType: 'security_settings',
      after: setting.settingsByGroup,
      severity: 'medium'
    })
    return setting
  }

  const normalized = sanitizeSettingsByGroup(setting.settingsByGroup || {})
  if (JSON.stringify(normalized) !== JSON.stringify(setting.settingsByGroup || {})) {
    setting.settingsByGroup = normalized
    setting.markModified('settingsByGroup')
    await setting.save()
  }
  return setting
}

export const createAuditLog = async ({
  actor = {},
  requestMeta = {},
  category = 'Security Logs',
  module = 'Audit & Security',
  action,
  description = '',
  targetType = '',
  targetId = '',
  before = null,
  after = null,
  changedFields = [],
  status = 'success',
  severity = 'low',
  companyId = null
} = {}) => {
  if (!action) return null
  const log = await AuditLog.create({
    companyId: companyId && mongoose.Types.ObjectId.isValid(companyId) ? companyId : null,
    actorUserId: actor.userId && mongoose.Types.ObjectId.isValid(actor.userId) ? actor.userId : null,
    actorName: actor.actorName || actor.name || 'System',
    actorEmail: actor.actorEmail || actor.email || '',
    actorRole: actor.actorRole || actor.role || '',
    panel: actor.panel || 'super_admin',
    category,
    module,
    action,
    targetType,
    targetId,
    description,
    before,
    after,
    changedFields,
    ipAddress: getClientIp(requestMeta),
    userAgent: requestMeta.userAgent || '',
    status,
    severity,
    dateTime: new Date()
  })
  return toLogPayload(log)
}

export const getSecuritySettings = async () => {
  const setting = await ensureSettingsDocument()
  return {
    data: {
      id: toId(setting._id),
      groups: SETTINGS_GROUPS,
      logCategories: LOG_CATEGORIES,
      settingsByGroup: sanitizeSettingsByGroup(setting.settingsByGroup || {}),
      database: getDatabaseStatus(),
      updatedAt: setting.updatedAt,
      updatedByName: setting.updatedByName || 'System'
    }
  }
}

export const updateSecuritySettings = async (payload = {}, actor = {}, requestMeta = {}) => {
  const setting = await ensureSettingsDocument()
  const previous = sanitizeSettingsByGroup(setting.settingsByGroup || {})
  let next = previous
  let action = 'SECURITY_SETTINGS_UPDATED'
  let description = 'Security settings were updated.'
  let targetId = 'all'

  if (payload.groupName) {
    const groupName = String(payload.groupName || '').trim()
    if (!GROUP_KEYS.has(groupName)) {
      throw Object.assign(new Error('Invalid settings group'), { statusCode: 400 })
    }
    next = {
      ...previous,
      [groupName]: sanitizeGroupSettings(groupName, payload.value || {})
    }
    action = 'SECURITY_SETTING_UPDATED'
    description = `${groupName} settings were updated.`
    targetId = groupName
  } else {
    next = sanitizeSettingsByGroup(payload.settingsByGroup || payload.value || {})
  }

  const changedFields = getChangedFields(previous, next)
  setting.settingsByGroup = next
  setting.updatedBy = actor.userId || null
  setting.updatedByName = actor.actorName || 'Super Admin'
  setting.markModified('settingsByGroup')
  await setting.save()

  await createAuditLog({
    actor,
    requestMeta,
    category: 'Configuration Changes',
    action,
    description,
    targetType: 'security_settings',
    targetId,
    before: previous,
    after: next,
    changedFields,
    severity: changedFields.length ? 'medium' : 'low'
  })

  return {
    data: {
      id: toId(setting._id),
      groups: SETTINGS_GROUPS,
      logCategories: LOG_CATEGORIES,
      settingsByGroup: next,
      database: getDatabaseStatus(),
      updatedAt: setting.updatedAt,
      updatedByName: setting.updatedByName
    },
    message: changedFields.length ? 'Security settings saved successfully' : 'No security setting changes detected'
  }
}

export const listAuditLogs = async (query = {}) => {
  const limit = Math.min(Math.max(Number(query.limit) || 100, 1), 500)
  const page = Math.max(Number(query.page) || 1, 1)
  const category = String(query.category || 'all').trim()
  const search = String(query.search || '').trim()
  const filter = {}

  if (category && category !== 'all') filter.category = category
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    filter.$or = [
      { actorName: regex },
      { actorEmail: regex },
      { module: regex },
      { action: regex },
      { description: regex },
      { ipAddress: regex },
      { userAgent: regex }
    ]
  }

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ dateTime: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter)
  ])

  return {
    items: items.map(toLogPayload),
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1)
  }
}

export const addManualAuditLog = async (payload = {}, actor = {}, requestMeta = {}) => {
  const category = LOG_CATEGORIES.includes(payload.category) ? payload.category : 'Security Logs'
  const item = await createAuditLog({
    actor,
    requestMeta,
    category,
    module: payload.module || 'Audit & Security',
    action: payload.action || 'MANUAL_ENTRY',
    description: payload.description || `Manual audit entry added in ${category}.`,
    targetType: 'audit_log',
    status: payload.status === 'failed' ? 'failed' : 'success',
    severity: ['low', 'medium', 'high', 'critical'].includes(payload.severity) ? payload.severity : 'low'
  })

  return {
    data: item,
    message: 'Audit log entry added successfully'
  }
}

export const exportAuditLogs = async (query = {}) => {
  const payload = await listAuditLogs({ ...query, limit: 500, page: 1 })
  await createAuditLog({
    actor: query.actor || {},
    requestMeta: query.requestMeta || {},
    category: 'Export Logs',
    action: 'AUDIT_LOGS_EXPORTED',
    description: `Exported ${payload.items.length} audit log records.`,
    targetType: 'audit_logs',
    targetId: query.category || 'all',
    severity: 'medium'
  })

  return {
    ...payload,
    exportedAt: new Date().toISOString()
  }
}
