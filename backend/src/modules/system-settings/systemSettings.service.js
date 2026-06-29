import crypto from 'node:crypto'
import { SystemSetting } from '../../models/systemSetting.model.js'
import { createAuditLog } from '../audit-security/auditSecurity.service.js'

export const SYSTEM_SETTING_SECTIONS = [
  { key: 'general_settings', title: 'General Settings', description: 'Application identity, support contact, and primary business details.' },
  { key: 'email_settings', title: 'Email Settings', description: 'SMTP configuration used for notifications and outbound mail.' },
  { key: 'sms_settings', title: 'SMS Settings', description: 'Fallback SMS delivery settings for alerts and verification.' },
  { key: 'whatsapp_settings', title: 'WhatsApp Settings', description: 'WhatsApp API connection details for rich message delivery.' },
  { key: 'notification_templates', title: 'Notification Templates', description: 'Default copy for platform notifications and welcome messages.' },
  { key: 'timezone_settings', title: 'Timezone Settings', description: 'Default timezone used for timestamps across the platform.' },
  { key: 'currency_settings', title: 'Currency Settings', description: 'Default currency displayed in billing and reports.' },
  { key: 'language_settings', title: 'Language Settings', description: 'Primary language selected for the platform experience.' },
  { key: 'theme_management', title: 'Theme Management', description: 'Color mode preference for the admin workspace.' },
  { key: 'branding_settings', title: 'Branding Settings', description: 'Primary brand color and visual identity controls.' },
  { key: 'date_format', title: 'Date Format', description: 'Preferred date format used throughout the UI.' },
  { key: 'file_upload_limits', title: 'File Upload Limits', description: 'Maximum upload size allowed for user files.' },
  { key: 'maintenance_mode', title: 'Maintenance Mode', description: 'Temporarily limit access while platform maintenance is in progress.' },
  { key: 'application_version', title: 'Application Version', description: 'Visible version tag for the current frontend build.' }
]

export const DEFAULT_SYSTEM_SETTINGS = {
  general_settings: {
    appName: 'HRMS Pro',
    supportEmail: 'support@hrmspro.com',
    supportPhone: '',
    businessEmail: ''
  },
  email_settings: {
    enabled: false,
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    smtpUser: '',
    smtpPassword: '',
    fromEmail: 'no-reply@hrmspro.com',
    fromName: 'HRMS Pro',
    secure: false
  },
  sms_settings: {
    enabled: false,
    provider: 'Twilio',
    senderId: 'HRMS',
    accountSid: '',
    apiKey: ''
  },
  whatsapp_settings: {
    enabled: false,
    provider: 'Meta Cloud API',
    phoneNumberId: 'WHATSAPP-001',
    businessAccountId: '',
    accessToken: ''
  },
  notification_templates: {
    welcome: 'Welcome to HRMS. Your account is now active.',
    passwordReset: 'Use the secure reset link to update your password.',
    invoiceGenerated: 'A new invoice is available in your billing workspace.',
    maintenanceNotice: 'The platform is currently under scheduled maintenance.'
  },
  timezone_settings: { timezone: 'Asia/Kolkata' },
  currency_settings: { currency: 'INR' },
  language_settings: { defaultLanguage: 'en' },
  theme_management: { theme: 'light' },
  branding_settings: {
    primaryColor: '#4f67f7',
    logoUrl: '',
    faviconUrl: ''
  },
  date_format: { format: 'DD-MM-YYYY' },
  file_upload_limits: {
    maxMb: 25,
    allowedFileTypes: 'pdf,doc,docx,xls,xlsx,png,jpg,jpeg'
  },
  maintenance_mode: {
    enabled: false,
    message: 'The platform is currently under scheduled maintenance. Please try again later.',
    startsAt: '',
    endsAt: ''
  },
  application_version: {
    version: process.env.APP_VERSION || 'v2.1.0',
    releaseChannel: process.env.APP_RELEASE_CHANNEL || 'stable'
  }
}

const SECTION_KEYS = new Set(SYSTEM_SETTING_SECTIONS.map((section) => section.key))
const SECRET_MASK = '********'
const SECRET_FIELDS = {
  email_settings: ['smtpPassword'],
  sms_settings: ['apiKey'],
  whatsapp_settings: ['accessToken']
}

const toId = (value) => String(value || '')
const createHttpError = (statusCode, message) => Object.assign(new Error(message), { statusCode })
const normalizeString = (value, fallback = '') => String(value ?? fallback).trim()
const normalizeBoolean = (value, fallback = false) => {
  if (typeof value === 'boolean') return value
  if (value === 'true') return true
  if (value === 'false') return false
  return Boolean(fallback)
}
const normalizeNumber = (value, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) => {
  const next = Number(value)
  if (!Number.isFinite(next)) return fallback
  return Math.min(max, Math.max(min, next))
}
const normalizeChoice = (value, allowed, fallback) => {
  const text = normalizeString(value, fallback)
  return allowed.includes(text) ? text : fallback
}

const getEncryptionKey = () => crypto
  .createHash('sha256')
  .update(process.env.SYSTEM_SETTINGS_SECRET || process.env.JWT_SECRET || 'hrms-system-settings-local-secret')
  .digest()

const isEncryptedSecret = (value) => Boolean(value && typeof value === 'object' && value.__secret === true)

const encryptSecret = (value) => {
  const text = normalizeString(value)
  if (!text) return ''
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv)
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return {
    __secret: true,
    algorithm: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    value: encrypted.toString('base64')
  }
}

const normalizeSecret = (value, previousValue = '') => {
  if (isEncryptedSecret(value)) return value
  const text = normalizeString(value)
  if (!text || text === SECRET_MASK || /^[-*•]+$/.test(text)) {
    return isEncryptedSecret(previousValue) ? previousValue : ''
  }
  return encryptSecret(text)
}

const maskSecret = (value) => (isEncryptedSecret(value) ? SECRET_MASK : '')

const sanitizeDateText = (value) => {
  const text = normalizeString(value)
  if (!text) return ''
  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

const sanitizeSection = (sectionKey, input = {}, previous = {}) => {
  const source = input && typeof input === 'object' ? input : {}
  const defaults = DEFAULT_SYSTEM_SETTINGS[sectionKey] || {}

  switch (sectionKey) {
    case 'general_settings':
      return {
        appName: normalizeString(source.appName, defaults.appName),
        supportEmail: normalizeString(source.supportEmail, defaults.supportEmail).toLowerCase(),
        supportPhone: normalizeString(source.supportPhone, defaults.supportPhone),
        businessEmail: normalizeString(source.businessEmail, defaults.businessEmail).toLowerCase()
      }
    case 'email_settings':
      return {
        enabled: normalizeBoolean(source.enabled, defaults.enabled),
        smtpHost: normalizeString(source.smtpHost, defaults.smtpHost),
        smtpPort: normalizeNumber(source.smtpPort, defaults.smtpPort, { min: 1, max: 65535 }),
        smtpUser: normalizeString(source.smtpUser, defaults.smtpUser),
        smtpPassword: normalizeSecret(source.smtpPassword, previous.smtpPassword),
        fromEmail: normalizeString(source.fromEmail, defaults.fromEmail).toLowerCase(),
        fromName: normalizeString(source.fromName, defaults.fromName),
        secure: normalizeBoolean(source.secure, defaults.secure)
      }
    case 'sms_settings':
      return {
        enabled: normalizeBoolean(source.enabled, defaults.enabled),
        provider: normalizeString(source.provider, defaults.provider),
        senderId: normalizeString(source.senderId, defaults.senderId).slice(0, 16),
        accountSid: normalizeString(source.accountSid, defaults.accountSid),
        apiKey: normalizeSecret(source.apiKey, previous.apiKey)
      }
    case 'whatsapp_settings':
      return {
        enabled: normalizeBoolean(source.enabled, defaults.enabled),
        provider: normalizeString(source.provider, defaults.provider),
        phoneNumberId: normalizeString(source.phoneNumberId, defaults.phoneNumberId),
        businessAccountId: normalizeString(source.businessAccountId, defaults.businessAccountId),
        accessToken: normalizeSecret(source.accessToken, previous.accessToken)
      }
    case 'notification_templates':
      return {
        welcome: normalizeString(source.welcome, defaults.welcome),
        passwordReset: normalizeString(source.passwordReset, defaults.passwordReset),
        invoiceGenerated: normalizeString(source.invoiceGenerated, defaults.invoiceGenerated),
        maintenanceNotice: normalizeString(source.maintenanceNotice, defaults.maintenanceNotice)
      }
    case 'timezone_settings':
      return { timezone: normalizeChoice(source.timezone, ['Asia/Kolkata', 'UTC', 'America/New_York', 'Europe/London'], defaults.timezone) }
    case 'currency_settings':
      return { currency: normalizeChoice(source.currency, ['INR', 'USD', 'EUR', 'GBP'], defaults.currency) }
    case 'language_settings':
      return { defaultLanguage: normalizeChoice(source.defaultLanguage, ['en', 'hi'], defaults.defaultLanguage) }
    case 'theme_management':
      return { theme: normalizeChoice(source.theme, ['light', 'dark', 'system'], defaults.theme) }
    case 'branding_settings':
      return {
        primaryColor: /^#[0-9a-f]{6}$/i.test(source.primaryColor || '') ? source.primaryColor : defaults.primaryColor,
        logoUrl: normalizeString(source.logoUrl, defaults.logoUrl),
        faviconUrl: normalizeString(source.faviconUrl, defaults.faviconUrl)
      }
    case 'date_format':
      return { format: normalizeChoice(source.format, ['DD-MM-YYYY', 'MM-DD-YYYY', 'YYYY-MM-DD'], defaults.format) }
    case 'file_upload_limits':
      return {
        maxMb: normalizeNumber(source.maxMb, defaults.maxMb, { min: 1, max: 500 }),
        allowedFileTypes: normalizeString(source.allowedFileTypes, defaults.allowedFileTypes).toLowerCase()
      }
    case 'maintenance_mode':
      return {
        enabled: normalizeBoolean(source.enabled, defaults.enabled),
        message: normalizeString(source.message, defaults.message),
        startsAt: sanitizeDateText(source.startsAt),
        endsAt: sanitizeDateText(source.endsAt)
      }
    case 'application_version':
      return {
        version: normalizeString(source.version, defaults.version),
        releaseChannel: normalizeChoice(source.releaseChannel, ['stable', 'beta', 'internal'], defaults.releaseChannel)
      }
    default:
      return {}
  }
}

const sanitizeSettingsBySection = (settingsBySection = {}, previous = {}) => SYSTEM_SETTING_SECTIONS.reduce((acc, section) => {
  acc[section.key] = sanitizeSection(section.key, {
    ...(DEFAULT_SYSTEM_SETTINGS[section.key] || {}),
    ...(settingsBySection?.[section.key] || {})
  }, previous?.[section.key] || {})
  return acc
}, {})

const maskSettingsBySection = (settingsBySection = {}) => {
  const masked = JSON.parse(JSON.stringify(settingsBySection || {}))
  Object.entries(SECRET_FIELDS).forEach(([sectionKey, fields]) => {
    fields.forEach((field) => {
      if (masked?.[sectionKey]?.[field] !== undefined) {
        masked[sectionKey][field] = maskSecret(settingsBySection?.[sectionKey]?.[field])
      }
    })
  })
  return masked
}

const getChangedFields = (before = {}, after = {}, prefix = '') => {
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})])
  return [...keys].flatMap((key) => {
    const path = prefix ? `${prefix}.${key}` : key
    const beforeValue = before?.[key]
    const afterValue = after?.[key]
    const bothObjects = beforeValue && afterValue && typeof beforeValue === 'object' && typeof afterValue === 'object'
      && !Array.isArray(beforeValue) && !Array.isArray(afterValue)

    if (bothObjects && !isEncryptedSecret(beforeValue) && !isEncryptedSecret(afterValue)) {
      return getChangedFields(beforeValue, afterValue, path)
    }
    return JSON.stringify(beforeValue ?? null) === JSON.stringify(afterValue ?? null) ? [] : [path]
  })
}

const toPayload = (setting) => ({
  data: {
    id: toId(setting._id),
    sections: SYSTEM_SETTING_SECTIONS,
    settingsBySection: maskSettingsBySection(setting.settingsBySection || {}),
    updatedAt: setting.updatedAt,
    updatedByName: setting.updatedByName || 'System'
  }
})

const actorName = (actor = {}) => actor.actorName || actor.name || 'Super Admin'

const ensureSystemSettingsDocument = async () => {
  let setting = await SystemSetting.findOne({ scope: 'platform' })
  if (!setting) {
    setting = await SystemSetting.create({
      scope: 'platform',
      settingsBySection: sanitizeSettingsBySection(DEFAULT_SYSTEM_SETTINGS),
      updatedByName: 'System'
    })
    await createAuditLog({
      actor: { actorName: 'System' },
      category: 'Configuration Changes',
      module: 'System Settings',
      action: 'SYSTEM_SETTINGS_INITIALIZED',
      description: 'Default system settings were created.',
      targetType: 'system_settings',
      targetId: toId(setting._id),
      after: maskSettingsBySection(setting.settingsBySection),
      severity: 'medium'
    })
    return setting
  }

  const normalized = sanitizeSettingsBySection(setting.settingsBySection || {}, setting.settingsBySection || {})
  if (JSON.stringify(normalized) !== JSON.stringify(setting.settingsBySection || {})) {
    setting.settingsBySection = normalized
    setting.markModified('settingsBySection')
    await setting.save()
  }

  return setting
}

export const getSystemSettings = async () => {
  const setting = await ensureSystemSettingsDocument()
  return toPayload(setting)
}

export const updateSystemSettings = async (payload = {}, actor = {}, requestMeta = {}) => {
  const setting = await ensureSystemSettingsDocument()
  const previous = sanitizeSettingsBySection(setting.settingsBySection || {}, setting.settingsBySection || {})
  let next = previous
  let action = 'SYSTEM_SETTINGS_UPDATED'
  let description = 'System settings were updated.'
  let targetId = 'all'

  const sectionKey = normalizeString(payload.sectionKey || payload.groupName)
  if (sectionKey) {
    if (!SECTION_KEYS.has(sectionKey)) throw createHttpError(400, 'Invalid system settings section')
    next = {
      ...previous,
      [sectionKey]: sanitizeSection(sectionKey, payload.value || {}, previous[sectionKey] || {})
    }
    action = 'SYSTEM_SETTING_SECTION_UPDATED'
    description = `${SYSTEM_SETTING_SECTIONS.find((section) => section.key === sectionKey)?.title || sectionKey} were updated.`
    targetId = sectionKey
  } else {
    next = sanitizeSettingsBySection(payload.settingsBySection || payload.value || {}, previous)
  }

  const changedFields = getChangedFields(previous, next)
  setting.settingsBySection = next
  setting.updatedBy = actor.userId || null
  setting.updatedByName = actorName(actor)
  setting.markModified('settingsBySection')
  await setting.save()

  await createAuditLog({
    actor,
    requestMeta,
    category: 'Configuration Changes',
    module: 'System Settings',
    action,
    description,
    targetType: 'system_settings',
    targetId,
    before: maskSettingsBySection(previous),
    after: maskSettingsBySection(next),
    changedFields,
    severity: changedFields.length ? 'medium' : 'low'
  })

  return {
    ...toPayload(setting),
    message: changedFields.length ? 'System settings saved successfully' : 'No system setting changes detected'
  }
}

export const getMaintenanceModeSnapshot = async () => {
  const setting = await SystemSetting.findOne({ scope: 'platform' }).lean()
  const maintenance = sanitizeSection(
    'maintenance_mode',
    setting?.settingsBySection?.maintenance_mode || DEFAULT_SYSTEM_SETTINGS.maintenance_mode,
    setting?.settingsBySection?.maintenance_mode || {}
  )
  return maintenance
}

export const systemMaintenanceGuard = async (req, res, next) => {
  if (req.method === 'OPTIONS') return next()
  const path = String(req.originalUrl || req.url || '')
  const allowed = [
    '/health',
    '/auth',
    '/api/auth',
    '/super-admin/system-settings',
    '/api/super-admin/system-settings'
  ]

  if (allowed.some((prefix) => path.startsWith(prefix))) return next()

  try {
    const maintenance = await getMaintenanceModeSnapshot()
    if (!maintenance.enabled) return next()
    return res.status(503).json({
      message: maintenance.message || DEFAULT_SYSTEM_SETTINGS.maintenance_mode.message,
      maintenanceMode: true,
      startsAt: maintenance.startsAt || '',
      endsAt: maintenance.endsAt || ''
    })
  } catch (_error) {
    return next()
  }
}
