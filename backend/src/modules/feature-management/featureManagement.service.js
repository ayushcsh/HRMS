import mongoose from 'mongoose'
import { Company } from '../../models/company.model.js'
import { FeatureManagementSetting } from '../../models/featureManagementSetting.model.js'
import { ALL_COMPANY_FEATURES, PLAN_FEATURE_KEYS, getPlanKey } from './featureCatalog.js'

const DEFAULT_USAGE_LIMITS = {
  maxEmployees: 500,
  maxHrUsers: 25,
  maxManagerUsers: 75,
  maxStorageGb: 250,
  monthlyPayrollRuns: 4,
  apiRequestsPerDay: 50000,
  monthlyReportExports: 2000,
  maxActiveDevices: 800
}

const ALLOWED_ROLES = new Set(['company_admin', 'admin', 'hr', 'manager', 'employee'])

const LEGACY_FLAG_TO_FEATURE_KEY = {
  moduleEnableDisable: 'role_module_access',
  apiFeatureAccess: 'api_access',
  customFeatureAccess: 'role_module_access',
  usageLimits: 'usage_limits',
  mobileAppAccess: 'mobile_app_access',
  whiteLabelControl: 'white_label',
  brandingAccess: 'branding',
  aiFeatureAccess: 'ai_center',
  premiumFeatureLock: 'premium_feature_lock'
}

const toId = (value) => String(value || '')

const normalizeCompanyId = (value) => {
  const text = String(value || '').trim()
  if (!text) return null
  if (!mongoose.Types.ObjectId.isValid(text)) {
    throw Object.assign(new Error('Invalid company id'), { statusCode: 400 })
  }
  return new mongoose.Types.ObjectId(text)
}

const getCompanyForSettings = async (companyId) => {
  if (!companyId) return null
  const company = await Company.findById(companyId).lean()
  if (!company) throw Object.assign(new Error('Company not found'), { statusCode: 404 })
  return company
}

const normalizeRole = (role) => {
  const normalized = String(role || '').trim().toLowerCase()
  if (!ALLOWED_ROLES.has(normalized)) {
    throw Object.assign(new Error('Invalid role'), { statusCode: 400 })
  }
  return normalized
}

const getPlanFeatureSet = (planName = '') => new Set(PLAN_FEATURE_KEYS[getPlanKey(planName)] || PLAN_FEATURE_KEYS.starter)

const getLegacyFeatureValue = (legacyFlags = {}, featureKey) => {
  const legacyEntry = Object.entries(LEGACY_FLAG_TO_FEATURE_KEY).find(([_legacyKey, mappedKey]) => mappedKey === featureKey)
  if (!legacyEntry) return undefined
  const [legacyKey] = legacyEntry
  return legacyFlags?.[legacyKey]
}

const getStoredEnabledValue = (storedFeature) => {
  if (typeof storedFeature === 'boolean') return storedFeature
  if (storedFeature && typeof storedFeature === 'object' && storedFeature.enabled !== undefined) return storedFeature.enabled
  return undefined
}

const getStoredOverrideValue = (storedFeature) => {
  if (storedFeature && typeof storedFeature === 'object' && storedFeature.overriddenBySuperAdmin !== undefined) {
    return Boolean(storedFeature.overriddenBySuperAdmin)
  }
  return false
}

const buildStructuredFeatures = ({ planName = 'Starter', existingFeatures = {}, legacyFlags = {}, incomingValues = null } = {}) => {
  const planFeatures = getPlanFeatureSet(planName)
  const incoming = incomingValues && typeof incomingValues === 'object' ? incomingValues : null
  const existing = existingFeatures && typeof existingFeatures === 'object' ? existingFeatures : {}

  return ALL_COMPANY_FEATURES.reduce((acc, feature) => {
    const planDefault = planFeatures.has(feature.key)
    const incomingValue = incoming && Object.prototype.hasOwnProperty.call(incoming, feature.key)
      ? incoming[feature.key]
      : undefined
    const storedFeature = existing[feature.key]
    const storedEnabled = getStoredEnabledValue(storedFeature)
    const legacyEnabled = getLegacyFeatureValue(legacyFlags, feature.key)
    const storedWasOverridden = getStoredOverrideValue(storedFeature)

    let enabled = planDefault
    if (incomingValue !== undefined) {
      enabled = Boolean(incomingValue)
    } else if (storedEnabled !== undefined) {
      enabled = storedWasOverridden ? Boolean(storedEnabled) : planDefault
    } else if (legacyEnabled !== undefined) {
      enabled = Boolean(legacyEnabled)
    }

    acc[feature.key] = {
      key: feature.key,
      label: feature.label,
      category: feature.category,
      type: feature.type,
      parent: feature.parent || null,
      enabled,
      planDefault,
      overriddenBySuperAdmin: enabled !== planDefault
    }
    return acc
  }, {})
}

const toBooleanFeatureMap = (features = {}) => ALL_COMPANY_FEATURES.reduce((acc, feature) => {
  acc[feature.key] = Boolean(getStoredEnabledValue(features?.[feature.key]))
  return acc
}, {})

const normalizeSettingFeatures = async (setting, company, { save = false } = {}) => {
  if (!setting) return null

  const previousFeatures = JSON.stringify(setting.features || {})
  const previousFlags = JSON.stringify(setting.featureFlags || {})
  const features = buildStructuredFeatures({
    planName: company?.plan || 'Starter',
    existingFeatures: setting.features || {},
    legacyFlags: setting.featureFlags || {}
  })
  setting.features = features
  setting.featureFlags = toBooleanFeatureMap(features)

  const changed = previousFeatures !== JSON.stringify(setting.features || {}) || previousFlags !== JSON.stringify(setting.featureFlags || {})
  if (save && changed) {
    setting.markModified('features')
    setting.markModified('featureFlags')
    await setting.save()
  }

  return setting
}

const sanitizeRoleModuleAccess = (input = {}) => {
  const source = input && typeof input === 'object' ? input : {}
  return Object.entries(source).reduce((acc, [moduleName, enabled]) => {
    const key = String(moduleName || '').trim()
    if (key) acc[key] = Boolean(enabled)
    return acc
  }, {})
}

const sanitizeUsageLimits = (input = {}) => {
  const source = input && typeof input === 'object' ? input : {}
  return Object.keys(DEFAULT_USAGE_LIMITS).reduce((acc, key) => {
    const value = Number(source[key])
    acc[key] = Number.isFinite(value) && value >= 0 ? value : DEFAULT_USAGE_LIMITS[key]
    return acc
  }, {})
}

const getSettingsDocument = async (companyId, { create = true, actor = {} } = {}) => {
  const company = normalizeCompanyId(companyId)
  const companyDoc = await getCompanyForSettings(company)

  const query = { company }
  let setting = await FeatureManagementSetting.findOne(query)
  if (!setting && create) {
    const features = buildStructuredFeatures({ planName: companyDoc?.plan || 'Starter' })
    setting = await FeatureManagementSetting.create({
      company,
      features,
      featureFlags: toBooleanFeatureMap(features),
      roleModuleAccess: {},
      usageLimits: DEFAULT_USAGE_LIMITS,
      updatedBy: actor.userId || null
    })
  }

  if (setting) await normalizeSettingFeatures(setting, companyDoc, { save: true })

  return { setting, company: companyDoc }
}

const toSettingsPayload = (setting, company) => {
  const features = buildStructuredFeatures({
    planName: company?.plan || 'Starter',
    existingFeatures: setting?.features || {},
    legacyFlags: setting?.featureFlags || {}
  })

  return {
    id: toId(setting?._id),
    companyId: company?._id ? toId(company._id) : toId(setting?.company),
    plan: company?.plan || '',
    catalog: ALL_COMPANY_FEATURES,
    features,
    value: toBooleanFeatureMap(features),
    usageLimits: {
      ...DEFAULT_USAGE_LIMITS,
      ...(setting?.usageLimits || {})
    },
    roleModuleAccess: setting?.roleModuleAccess || {},
    updatedAt: setting?.updatedAt || null
  }
}

export const getFeatureFlags = async (companyId = '') => {
  const { setting, company } = await getSettingsDocument(companyId, { create: Boolean(companyId) })
  return { data: toSettingsPayload(setting, company) }
}

export const updateFeatureFlags = async ({ companyId = '', value = {} } = {}, actor = {}) => {
  const { setting, company } = await getSettingsDocument(companyId, { actor })
  const features = buildStructuredFeatures({
    planName: company?.plan || 'Starter',
    existingFeatures: setting.features || {},
    legacyFlags: setting.featureFlags || {},
    incomingValues: value
  })
  setting.features = features
  setting.featureFlags = toBooleanFeatureMap(features)
  setting.updatedBy = actor.userId || null
  setting.markModified('features')
  setting.markModified('featureFlags')
  await setting.save()
  return {
    data: toSettingsPayload(setting, company),
    message: 'Feature settings saved successfully'
  }
}

export const getRoleModuleAccess = async ({ companyId = '', role = '' } = {}) => {
  const normalizedRole = normalizeRole(role)
  const { setting } = await getSettingsDocument(companyId, { create: Boolean(companyId) })
  return {
    data: {
      companyId: toId(setting?.company || companyId),
      role: normalizedRole,
      value: setting?.roleModuleAccess?.[normalizedRole] || {}
    }
  }
}

export const updateRoleModuleAccess = async ({ companyId = '', role = '', value = {} } = {}, actor = {}) => {
  const normalizedRole = normalizeRole(role)
  const { setting } = await getSettingsDocument(companyId, { actor })
  setting.roleModuleAccess = {
    ...(setting.roleModuleAccess || {}),
    [normalizedRole]: sanitizeRoleModuleAccess(value)
  }
  setting.updatedBy = actor.userId || null
  setting.markModified('roleModuleAccess')
  await setting.save()
  return {
    data: {
      companyId: toId(setting.company),
      role: normalizedRole,
      value: setting.roleModuleAccess[normalizedRole]
    },
    message: 'Role module access saved successfully'
  }
}

export const getUsageLimits = async (companyId = '') => {
  const { setting } = await getSettingsDocument(companyId, { create: Boolean(companyId) })
  return {
    data: {
      companyId: toId(setting?.company || companyId),
      value: {
        ...DEFAULT_USAGE_LIMITS,
        ...(setting?.usageLimits || {})
      }
    }
  }
}

export const updateUsageLimits = async ({ companyId = '', value = {} } = {}, actor = {}) => {
  const { setting } = await getSettingsDocument(companyId, { actor })
  setting.usageLimits = sanitizeUsageLimits(value)
  setting.updatedBy = actor.userId || null
  await setting.save()
  return {
    data: {
      companyId: toId(setting.company),
      value: setting.usageLimits
    },
    message: 'Usage limits saved successfully'
  }
}

export const ensureCompanyFeatureSettings = async (companyId, actor = {}) => {
  const { setting, company } = await getSettingsDocument(companyId, { create: true, actor })
  return toSettingsPayload(setting, company)
}
