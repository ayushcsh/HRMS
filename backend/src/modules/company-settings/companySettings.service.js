import mongoose from 'mongoose'
import { Company } from '../../models/company.model.js'
import { CompanySetting } from '../../models/companySetting.model.js'
import { getLeavePolicy } from '../leaves/leaves.service.js'

const HOLIDAYS_COLLECTION = 'holidays'
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const DEFAULT_SETTINGS = {
  officeTiming: { startTime: '09:00', endTime: '18:00', timezone: 'Asia/Kolkata' },
  workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  attendanceRules: { workHoursPerDay: 8, graceMinutes: 15, halfDayHours: 4 },
  payrollSettings: { payDay: 30, pfEnabled: false, pfPercent: 0, esiEnabled: false, esiPercent: 0 }
}

const createError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode })
const normalizeText = (value = '') => String(value || '').trim()
const normalizeBoolean = (value, fallback = false) => {
  if (typeof value === 'boolean') return value
  if (value === 'true') return true
  if (value === 'false') return false
  return fallback
}

const normalizeNumber = (value, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) => {
  const next = Number(value)
  if (!Number.isFinite(next)) return fallback
  return Math.min(max, Math.max(min, next))
}

const toObjectId = (value) => {
  const id = normalizeText(value)
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null
}

const toId = (value) => String(value || '')

const sanitizeDate = (value) => {
  const text = normalizeText(value)
  if (!text) return ''
  const date = new Date(`${text}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) throw createError('Invalid holiday date', 400)
  return date.toISOString()
}

const ensureHolidayIndexes = async (tenantDb) => {
  await tenantDb.collection(HOLIDAYS_COLLECTION).createIndex({ date: 1 })
  await tenantDb.collection(HOLIDAYS_COLLECTION).createIndex({ name: 1 })
}

const ensureCompanySetting = async (companyId, authUser = {}) => {
  const companyObjectId = toObjectId(companyId)
  if (!companyObjectId) throw createError('Invalid company id', 400)

  let settings = await CompanySetting.findOne({ companyId: companyObjectId })
  if (!settings) {
    settings = await CompanySetting.create({
      companyId: companyObjectId,
      ...DEFAULT_SETTINGS,
      updatedBy: authUser?._id || authUser?.id || null,
      updatedByName: authUser?.name || 'System'
    })
  }

  return settings
}

const mapCompanyProfile = (company = {}) => ({
  id: toId(company._id),
  _id: toId(company._id),
  name: company.companyName || '',
  email: company.email || '',
  phone: company.phone || '',
  address: company.address || '',
  website: company.website || '',
  branches: Array.isArray(company.branches)
    ? company.branches.map((branch) => ({
        id: toId(branch._id),
        _id: toId(branch._id),
        name: branch.name || '',
        code: branch.code || '',
        phone: branch.phone || '',
        address: branch.address || '',
        city: branch.city || '',
        state: branch.state || '',
        country: branch.country || '',
        status: branch.status || 'active'
      }))
    : []
})

const mapHoliday = (doc = {}) => ({
  id: toId(doc._id),
  _id: toId(doc._id),
  name: doc.name || '',
  date: doc.date || '',
  type: doc.type || '',
  description: doc.description || '',
  createdAt: doc.createdAt || null,
  updatedAt: doc.updatedAt || null
})

const loadHolidays = async (tenantDb) => {
  try {
    await ensureHolidayIndexes(tenantDb)
    const items = await tenantDb.collection(HOLIDAYS_COLLECTION).find({}).sort({ date: 1, createdAt: -1 }).toArray()
    return items.map(mapHoliday)
  } catch (_error) {
    return []
  }
}

const sanitizeOfficeTiming = (payload = {}) => {
  const startTime = normalizeText(payload.startTime || DEFAULT_SETTINGS.officeTiming.startTime)
  const endTime = normalizeText(payload.endTime || DEFAULT_SETTINGS.officeTiming.endTime)
  const timezone = normalizeText(payload.timezone || DEFAULT_SETTINGS.officeTiming.timezone)

  if (!/^\d{2}:\d{2}$/.test(startTime)) throw createError('Start time must be in HH:MM format', 400)
  if (!/^\d{2}:\d{2}$/.test(endTime)) throw createError('End time must be in HH:MM format', 400)
  if (endTime <= startTime) throw createError('End time must be after start time', 400)

  return { startTime, endTime, timezone }
}

const sanitizeWorkingDays = (workingDays = []) => {
  const items = Array.isArray(workingDays) ? workingDays.map(normalizeText).filter(Boolean) : []
  const unique = [...new Set(items)]
  if (!unique.length) throw createError('Select at least one working day', 400)
  const invalid = unique.filter((item) => !DAY_NAMES.includes(item))
  if (invalid.length) throw createError('Working days contain invalid values', 400)
  return unique
}

const sanitizeAttendanceRules = (payload = {}) => ({
  workHoursPerDay: normalizeNumber(payload.workHoursPerDay, DEFAULT_SETTINGS.attendanceRules.workHoursPerDay, { min: 0, max: 24 }),
  graceMinutes: normalizeNumber(payload.graceMinutes, DEFAULT_SETTINGS.attendanceRules.graceMinutes, { min: 0, max: 180 }),
  halfDayHours: normalizeNumber(payload.halfDayHours, DEFAULT_SETTINGS.attendanceRules.halfDayHours, { min: 0, max: 24 })
})

const sanitizePayrollSettings = (payload = {}) => ({
  payDay: normalizeNumber(payload.payDay, DEFAULT_SETTINGS.payrollSettings.payDay, { min: 1, max: 31 }),
  pfEnabled: normalizeBoolean(payload.pfEnabled, DEFAULT_SETTINGS.payrollSettings.pfEnabled),
  pfPercent: normalizeNumber(payload.pfPercent, DEFAULT_SETTINGS.payrollSettings.pfPercent, { min: 0, max: 100 }),
  esiEnabled: normalizeBoolean(payload.esiEnabled, DEFAULT_SETTINGS.payrollSettings.esiEnabled),
  esiPercent: normalizeNumber(payload.esiPercent, DEFAULT_SETTINGS.payrollSettings.esiPercent, { min: 0, max: 100 })
})

export const getCompanySettings = async ({ company, tenantDb, authUser }) => {
  const [companyDoc, settings, holidays, leavePolicyRes] = await Promise.all([
    Company.findById(company?._id).lean(),
    ensureCompanySetting(company?._id, authUser),
    loadHolidays(tenantDb),
    getLeavePolicy({ tenantDb, company })
  ])

  return {
    data: {
      companyProfile: mapCompanyProfile(companyDoc || company || {}),
      officeTiming: settings.officeTiming || DEFAULT_SETTINGS.officeTiming,
      workingDays: Array.isArray(settings.workingDays) ? settings.workingDays : DEFAULT_SETTINGS.workingDays,
      attendanceRules: settings.attendanceRules || DEFAULT_SETTINGS.attendanceRules,
      leavePolicy: leavePolicyRes?.data || leavePolicyRes?.item || {},
      payrollSettings: settings.payrollSettings || DEFAULT_SETTINGS.payrollSettings,
      holidays
    }
  }
}

export const updateCompanyProfile = async ({ company, authUser }, payload = {}) => {
  const companyObjectId = toObjectId(company?._id)
  if (!companyObjectId) throw createError('Invalid company id', 400)

  const email = normalizeText(payload.email).toLowerCase()
  const phone = normalizeText(payload.phone)
  if (!email) throw createError('Company email is required', 400)
  if (!phone) throw createError('Phone is required', 400)

  const companyDoc = await Company.findByIdAndUpdate(
    companyObjectId,
    {
      $set: {
        email,
        phone,
        address: normalizeText(payload.address),
        website: normalizeText(payload.website),
        updatedBy: authUser?._id || authUser?.id || null
      }
    },
    { new: true }
  ).lean()

  return {
    data: mapCompanyProfile(companyDoc),
    message: 'Company profile saved successfully'
  }
}

export const updateOfficeTiming = async ({ company, authUser }, payload = {}) => {
  const settings = await ensureCompanySetting(company?._id, authUser)
  settings.officeTiming = sanitizeOfficeTiming(payload)
  settings.updatedBy = authUser?._id || authUser?.id || null
  settings.updatedByName = authUser?.name || 'Company Admin'
  await settings.save()

  return {
    data: settings.officeTiming,
    message: 'Office timing saved successfully'
  }
}

export const updateWorkingDays = async ({ company, authUser }, workingDays = []) => {
  const settings = await ensureCompanySetting(company?._id, authUser)
  settings.workingDays = sanitizeWorkingDays(workingDays)
  settings.updatedBy = authUser?._id || authUser?.id || null
  settings.updatedByName = authUser?.name || 'Company Admin'
  await settings.save()

  return {
    data: settings.workingDays,
    message: 'Working days saved successfully'
  }
}

export const updateAttendanceRules = async ({ company, authUser }, payload = {}) => {
  const settings = await ensureCompanySetting(company?._id, authUser)
  settings.attendanceRules = sanitizeAttendanceRules(payload)
  settings.updatedBy = authUser?._id || authUser?.id || null
  settings.updatedByName = authUser?.name || 'Company Admin'
  await settings.save()

  return {
    data: settings.attendanceRules,
    message: 'Attendance rules saved successfully'
  }
}

export const updatePayrollSettings = async ({ company, authUser }, payload = {}) => {
  const settings = await ensureCompanySetting(company?._id, authUser)
  settings.payrollSettings = sanitizePayrollSettings(payload)
  settings.updatedBy = authUser?._id || authUser?.id || null
  settings.updatedByName = authUser?.name || 'Company Admin'
  await settings.save()

  return {
    data: settings.payrollSettings,
    message: 'Payroll settings saved successfully'
  }
}

export const addHoliday = async ({ tenantDb }, payload = {}) => {
  const name = normalizeText(payload.name)
  if (!name) throw createError('Holiday name is required', 400)

  await ensureHolidayIndexes(tenantDb)
  const doc = {
    name,
    date: sanitizeDate(payload.date),
    type: normalizeText(payload.type),
    description: normalizeText(payload.description),
    createdAt: new Date(),
    updatedAt: new Date()
  }

  const result = await tenantDb.collection(HOLIDAYS_COLLECTION).insertOne(doc)
  const item = await tenantDb.collection(HOLIDAYS_COLLECTION).findOne({ _id: result.insertedId })
  return {
    data: mapHoliday(item),
    message: 'Holiday added successfully'
  }
}

export const deleteHoliday = async ({ tenantDb }, id) => {
  const holidayId = toObjectId(id)
  if (!holidayId) throw createError('Invalid holiday id', 400)

  await ensureHolidayIndexes(tenantDb)
  const item = await tenantDb.collection(HOLIDAYS_COLLECTION).findOne({ _id: holidayId })
  if (!item) throw createError('Holiday not found', 404)

  await tenantDb.collection(HOLIDAYS_COLLECTION).deleteOne({ _id: holidayId })
  return {
    data: mapHoliday(item),
    message: 'Holiday removed successfully'
  }
}
