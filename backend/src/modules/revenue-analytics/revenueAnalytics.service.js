import mongoose from 'mongoose'
import { Company } from '../../models/company.model.js'
import { Invoice } from '../../models/invoice.model.js'
import { Payment } from '../../models/payment.model.js'
import { RevenueAnalyticsRecord } from '../../models/revenueAnalytics.model.js'
import { Subscription } from '../../models/subscription.model.js'
import { SubscriptionPlan } from '../../models/subscriptionPlan.model.js'

const toId = (value) => String(value || '')
const toPlain = (doc) => {
  if (!doc) return null
  const item = typeof doc.toObject === 'function' ? doc.toObject() : doc
  return { ...item, id: toId(item._id), _id: toId(item._id) }
}

const isRevenuePayment = (payment) => ['completed', 'paid', 'success'].includes(String(payment?.status || '').toLowerCase())

const getPaymentTimestamp = (payment) => {
  const status = String(payment?.status || '').toLowerCase()
  const date =
    payment?.transactionDate ||
    (status === 'refunded' ? payment?.refundedAt : null) ||
    payment?.createdAt ||
    payment?.updatedAt ||
    Date.now()

  const parsed = new Date(date)
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed
}

const getPlanNameFromSubscription = (subscription) => {
  if (!subscription) return ''
  if (subscription.customPlan && typeof subscription.customPlan === 'object') return subscription.customPlan.name || ''
  if (subscription.plan && typeof subscription.plan === 'object') return subscription.plan.name || ''
  return typeof subscription.plan === 'string' ? subscription.plan : ''
}

const normalizePlanSource = (subscription) => {
  if (!subscription) return 'system'
  if (subscription.customPlan) return 'custom'
  if (subscription.plan) return 'plan'
  return 'system'
}

const createTransactionRecord = (payment) => {
  const invoice = payment.invoice || null
  const subscription = invoice?.subscription || null
  const company = payment.company || invoice?.company || subscription?.company || null
  const timestamp = getPaymentTimestamp(payment)
  const year = String(timestamp.getFullYear())
  const month = `${year}-${String(timestamp.getMonth() + 1).padStart(2, '0')}`
  const amount = Number(payment.amount || 0)
  const signedAmount = String(payment.status || '').toLowerCase() === 'refunded' ? -Math.abs(amount) : amount
  const planName = getPlanNameFromSubscription(subscription) || company?.plan || ''

  return {
    metricType: 'transaction',
    periodType: 'transaction',
    periodKey: month,
    company: company?._id || null,
    companyName: company?.companyName || '',
    subscription: subscription?._id || null,
    invoice: invoice?._id || null,
    payment: payment._id,
    planName,
    planSource: normalizePlanSource(subscription),
    transactionRef: payment.transactionRef || `TX-${toId(payment._id).slice(-6).toUpperCase()}`,
    invoiceNumber: invoice?.invoiceNumber || '',
    amount: Math.abs(amount),
    metricValue: signedAmount,
    method: payment.method || '',
    status: String(payment.status || 'completed').toLowerCase(),
    currency: company?.currency || 'INR',
    sourceUpdatedAt: payment.updatedAt || payment.createdAt || timestamp,
    recordedAt: timestamp,
    metadata: {
      paymentId: toId(payment._id),
      refundedAt: payment.refundedAt || null
    }
  }
}

const groupBy = (items, keyFn) => {
  const grouped = new Map()
  for (const item of items) {
    const key = keyFn(item)
    const current = grouped.get(key) || []
    current.push(item)
    grouped.set(key, current)
  }
  return grouped
}

const sum = (items, selector) => items.reduce((total, item) => total + Number(selector(item) || 0), 0)

const ACTIVE_COMPANY_STATUSES = new Set(['active'])
const ACTIVE_SUBSCRIPTION_STATUSES = new Set(['active'])
const FALLBACK_PLAN_PRICES = new Map([
  ['starter', { monthlyPrice: 799, yearlyPrice: 7999 }],
  ['growth', { monthlyPrice: 1499, yearlyPrice: 14999 }],
  ['enterprise', { monthlyPrice: 2499, yearlyPrice: 24999 }],
  ['custom', { monthlyPrice: 0, yearlyPrice: 0 }]
])

const getObjectId = (value) => {
  if (!value) return ''
  if (value._id) return toId(value._id)
  return toId(value)
}

const normalizeDate = (value, fallback = new Date()) => {
  const date = new Date(value || fallback)
  return Number.isNaN(date.getTime()) ? new Date(fallback) : date
}

const toMonthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
const toYearKey = (date) => String(date.getFullYear())
const getMonthStart = (periodKey) => {
  const [year, month] = String(periodKey || '').split('-').map(Number)
  return new Date(year || new Date().getFullYear(), (month || 1) - 1, 1)
}
const getMonthEnd = (periodKey) => {
  const start = getMonthStart(periodKey)
  return new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999)
}
const addMonths = (date, amount) => new Date(date.getFullYear(), date.getMonth() + amount, 1)

const getPaymentCompanyId = (payment) => {
  const invoice = payment.invoice || null
  const subscription = invoice?.subscription || null
  const company = payment.company || invoice?.company || subscription?.company || null
  return getObjectId(company)
}

const getPaymentCompanyName = (payment) => {
  const invoice = payment.invoice || null
  const subscription = invoice?.subscription || null
  const company = payment.company || invoice?.company || subscription?.company || null
  return company?.companyName || ''
}

const getPaymentCurrency = (payment) => {
  const invoice = payment.invoice || null
  const subscription = invoice?.subscription || null
  const company = payment.company || invoice?.company || subscription?.company || null
  return company?.currency || 'INR'
}

const getPlanLookupKey = (value) => String(value || '').trim().toLowerCase()
const buildPlanLookup = (plans = []) => {
  const lookup = new Map()
  for (const plan of plans) {
    const key = getPlanLookupKey(plan?.name)
    if (key) lookup.set(key, plan)
  }
  return lookup
}

const getPlanPrices = (plan) => {
  const monthlyPrice = Number(plan?.monthlyPrice ?? plan?.price ?? 0)
  const yearlyPrice = Number(plan?.yearlyPrice ?? 0) || monthlyPrice * 12
  return {
    monthlyPrice,
    yearlyPrice
  }
}

const getSubscriptionPricing = (subscription) => {
  const plan =
    subscription?.customPlan && typeof subscription.customPlan === 'object'
      ? subscription.customPlan
      : subscription?.plan && typeof subscription.plan === 'object'
        ? subscription.plan
        : null
  const { monthlyPrice, yearlyPrice } = getPlanPrices(plan)
  const billingCycle = String(subscription?.billingCycle || 'monthly').toLowerCase()
  const monthlyValue = billingCycle === 'yearly'
    ? yearlyPrice / 12 || monthlyPrice
    : monthlyPrice || yearlyPrice / 12
  const annualValue = yearlyPrice || monthlyValue * 12

  return {
    monthlyValue: Number(monthlyValue || 0),
    annualValue: Number(annualValue || 0),
    billingCycle,
    planName: getPlanNameFromSubscription(subscription) || 'Unassigned',
    planSource: normalizePlanSource(subscription)
  }
}

const getCompanyPlanPricing = (company, planLookup) => {
  const planName = String(company?.plan || 'Starter').trim() || 'Starter'
  const planKey = getPlanLookupKey(planName)
  const plan = planLookup.get(planKey)
  const fallbackPlan = FALLBACK_PLAN_PRICES.get(planKey)
  const priceSource = plan || fallbackPlan
  const { monthlyPrice, yearlyPrice } = getPlanPrices(priceSource)
  const monthlyValue = monthlyPrice || yearlyPrice / 12
  const annualValue = yearlyPrice || monthlyValue * 12

  return {
    monthlyValue: Number(monthlyValue || 0),
    annualValue: Number(annualValue || 0),
    billingCycle: 'monthly',
    planName,
    planSource: plan ? 'company_plan' : fallbackPlan ? 'default_plan' : 'company'
  }
}

const getLatestSourceDate = (...values) => values
  .filter(Boolean)
  .map((value) => normalizeDate(value))
  .sort((a, b) => b.getTime() - a.getTime())[0] || new Date()

const buildRecurringCompanyEntries = ({ subscriptions = [], companies = [], plans = [] }) => {
  const companyMap = new Map(companies.map((company) => [toId(company._id), company]))
  const planLookup = buildPlanLookup(plans)
  const entriesByCompany = new Map()

  for (const subscription of subscriptions) {
    const subscriptionStatus = String(subscription.status || '').toLowerCase()
    if (!ACTIVE_SUBSCRIPTION_STATUSES.has(subscriptionStatus)) continue

    const companyId = getObjectId(subscription.company)
    const company = subscription.company && typeof subscription.company === 'object'
      ? subscription.company
      : companyMap.get(companyId)
    if (!company || !ACTIVE_COMPANY_STATUSES.has(String(company.status || '').toLowerCase())) continue

    const pricing = getSubscriptionPricing(subscription)
    const sourceUpdatedAt = getLatestSourceDate(subscription.updatedAt, subscription.createdAt, company.updatedAt, company.createdAt)
    const existing = entriesByCompany.get(companyId)
    if (existing && normalizeDate(existing.sourceUpdatedAt).getTime() >= sourceUpdatedAt.getTime()) continue

    entriesByCompany.set(companyId, {
      companyId,
      companyObjectId: company._id,
      companyName: company.companyName || '',
      currency: company.currency || 'INR',
      startDate: normalizeDate(subscription.startDate || subscription.createdAt || company.createdAt),
      endDate: subscription.endDate ? normalizeDate(subscription.endDate) : null,
      sourceUpdatedAt,
      ...pricing
    })
  }

  for (const company of companies) {
    const companyId = toId(company._id)
    if (entriesByCompany.has(companyId)) continue
    if (!ACTIVE_COMPANY_STATUSES.has(String(company.status || '').toLowerCase())) continue

    const pricing = getCompanyPlanPricing(company, planLookup)
    entriesByCompany.set(companyId, {
      companyId,
      companyObjectId: company._id,
      companyName: company.companyName || '',
      currency: company.currency || 'INR',
      startDate: normalizeDate(company.createdAt || Date.now()),
      endDate: null,
      sourceUpdatedAt: getLatestSourceDate(company.updatedAt, company.createdAt),
      ...pricing
    })
  }

  return [...entriesByCompany.values()]
}

const isEntryActiveInMonth = (entry, periodKey) => {
  const start = getMonthStart(periodKey)
  const end = getMonthEnd(periodKey)
  return entry.startDate <= end && (!entry.endDate || entry.endDate >= start)
}

const countActiveMonthsInYear = (entry, year) => {
  let count = 0
  for (let month = 0; month < 12; month += 1) {
    if (isEntryActiveInMonth(entry, `${year}-${String(month + 1).padStart(2, '0')}`)) count += 1
  }
  return count
}

const sumPaymentsByCompany = (payments) => {
  const grouped = new Map()
  for (const payment of payments) {
    const companyId = getPaymentCompanyId(payment) || 'unknown'
    const current = grouped.get(companyId) || {
      total: 0,
      count: 0,
      companyName: getPaymentCompanyName(payment),
      currency: getPaymentCurrency(payment),
      latestDate: null
    }
    current.total += Number(payment.amount || 0)
    current.count += 1
    current.latestDate = getLatestSourceDate(current.latestDate, payment.updatedAt, payment.createdAt, payment.transactionDate)
    grouped.set(companyId, current)
  }
  return grouped
}

const calculateMonthRevenue = ({ periodKey, payments, recurringEntries }) => {
  const paymentByCompany = sumPaymentsByCompany(payments)
  const activeEntries = recurringEntries.filter((entry) => isEntryActiveInMonth(entry, periodKey))
  let total = 0
  let recurringExpectedRevenue = 0
  let companyCount = 0
  let recurringCompaniesWithoutPayment = 0
  let sourceUpdatedAt = null

  for (const entry of activeEntries) {
    const paid = paymentByCompany.get(entry.companyId)
    const paidValue = Number(paid?.total || 0)
    const expectedValue = Number(entry.monthlyValue || 0)
    total += Math.max(paidValue, expectedValue)
    recurringExpectedRevenue += expectedValue
    companyCount += 1
    sourceUpdatedAt = getLatestSourceDate(sourceUpdatedAt, entry.sourceUpdatedAt, paid?.latestDate)
    if (paid) {
      paymentByCompany.delete(entry.companyId)
    } else {
      recurringCompaniesWithoutPayment += 1
    }
  }

  for (const paid of paymentByCompany.values()) {
    total += Number(paid.total || 0)
    sourceUpdatedAt = getLatestSourceDate(sourceUpdatedAt, paid.latestDate)
  }

  return {
    total,
    recurringExpectedRevenue,
    bookedRevenue: sum(payments, (payment) => Number(payment.amount || 0)),
    paymentCount: payments.length,
    companyCount,
    recurringCompaniesWithoutPayment,
    currency: activeEntries[0]?.currency || (payments[0] ? getPaymentCurrency(payments[0]) : 'INR'),
    sourceUpdatedAt: sourceUpdatedAt || getMonthEnd(periodKey)
  }
}

const calculateAnnualRevenue = ({ year, payments, recurringEntries }) => {
  const paymentByCompany = sumPaymentsByCompany(payments)
  const activeEntries = recurringEntries.filter((entry) => countActiveMonthsInYear(entry, year) > 0)
  let total = 0
  let recurringExpectedRevenue = 0
  let companyCount = 0
  let sourceUpdatedAt = null

  for (const entry of activeEntries) {
    const activeMonths = countActiveMonthsInYear(entry, year)
    const paid = paymentByCompany.get(entry.companyId)
    const paidValue = Number(paid?.total || 0)
    const expectedValue = entry.billingCycle === 'yearly'
      ? Number(entry.annualValue || 0)
      : Number(entry.monthlyValue || 0) * activeMonths
    total += Math.max(paidValue, expectedValue)
    recurringExpectedRevenue += expectedValue
    companyCount += 1
    sourceUpdatedAt = getLatestSourceDate(sourceUpdatedAt, entry.sourceUpdatedAt, paid?.latestDate)
    if (paid) paymentByCompany.delete(entry.companyId)
  }

  for (const paid of paymentByCompany.values()) {
    total += Number(paid.total || 0)
    sourceUpdatedAt = getLatestSourceDate(sourceUpdatedAt, paid.latestDate)
  }

  return {
    total,
    recurringExpectedRevenue,
    bookedRevenue: sum(payments, (payment) => Number(payment.amount || 0)),
    paymentCount: payments.length,
    companyCount,
    currency: activeEntries[0]?.currency || (payments[0] ? getPaymentCurrency(payments[0]) : 'INR'),
    sourceUpdatedAt: sourceUpdatedAt || new Date(year, 11, 31, 23, 59, 59, 999)
  }
}

const buildSummaryRecords = ({ payments, subscriptions, companies, plans }) => {
  const records = []
  const revenuePayments = payments.filter(isRevenuePayment)
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonthKey = toMonthKey(now)
  const currentYearKey = toYearKey(now)
  const recurringEntries = buildRecurringCompanyEntries({ subscriptions, companies, plans })

  const monthlyGroups = groupBy(revenuePayments, (payment) => {
    const date = getPaymentTimestamp(payment)
    return toMonthKey(date)
  })

  const annualGroups = groupBy(revenuePayments, (payment) => toYearKey(getPaymentTimestamp(payment)))

  const recentMonthKeys = Array.from({ length: 12 }, (_value, index) => toMonthKey(addMonths(new Date(currentYear, now.getMonth(), 1), -index)))
  const monthlyPeriodKeys = [...new Set([...recentMonthKeys, ...monthlyGroups.keys()])].sort()
  for (const periodKey of monthlyPeriodKeys) {
    const group = monthlyGroups.get(periodKey) || []
    const calculation = calculateMonthRevenue({ periodKey, payments: group, recurringEntries })
    if (!calculation.total && !calculation.paymentCount && !calculation.companyCount) continue
    const periodStart = getMonthStart(periodKey)
    records.push({
      metricType: 'monthly_revenue',
      periodType: 'month',
      periodKey,
      metricValue: calculation.total,
      amount: calculation.total,
      status: 'active',
      currency: calculation.currency,
      recordedAt: periodStart,
      sourceUpdatedAt: calculation.sourceUpdatedAt,
      metadata: {
        source: 'companies_subscriptions_payments',
        paymentCount: calculation.paymentCount,
        companyCount: calculation.companyCount,
        recurringCompaniesWithoutPayment: calculation.recurringCompaniesWithoutPayment,
        bookedRevenue: calculation.bookedRevenue,
        recurringExpectedRevenue: calculation.recurringExpectedRevenue
      }
    })
  }

  const earliestRecurringYear = recurringEntries.length
    ? Math.min(...recurringEntries.map((entry) => entry.startDate.getFullYear()))
    : currentYear
  const earliestPaymentYear = revenuePayments.length
    ? Math.min(...revenuePayments.map((payment) => getPaymentTimestamp(payment).getFullYear()))
    : currentYear
  const firstYear = Math.min(earliestRecurringYear, earliestPaymentYear, currentYear)
  const annualPeriodKeys = new Set([...annualGroups.keys(), currentYearKey])
  for (let year = firstYear; year <= currentYear; year += 1) annualPeriodKeys.add(String(year))

  for (const periodKey of [...annualPeriodKeys].sort()) {
    const group = annualGroups.get(periodKey) || []
    const year = Number(periodKey)
    const calculation = calculateAnnualRevenue({ year, payments: group, recurringEntries })
    if (!calculation.total && !calculation.paymentCount && !calculation.companyCount) continue
    records.push({
      metricType: 'annual_revenue',
      periodType: 'year',
      periodKey,
      metricValue: calculation.total,
      amount: calculation.total,
      status: 'active',
      currency: calculation.currency,
      recordedAt: new Date(year, 0, 1),
      sourceUpdatedAt: calculation.sourceUpdatedAt,
      metadata: {
        source: 'companies_subscriptions_payments',
        paymentCount: calculation.paymentCount,
        companyCount: calculation.companyCount,
        bookedRevenue: calculation.bookedRevenue,
        recurringExpectedRevenue: calculation.recurringExpectedRevenue
      }
    })
  }

  const forecastMonthKeys = recentMonthKeys.slice(0, 3)
  const recentMonthlyTotals = forecastMonthKeys.map((periodKey) => calculateMonthRevenue({
    periodKey,
    payments: monthlyGroups.get(periodKey) || [],
    recurringEntries
  }).total)
  const forecast = recentMonthlyTotals.length
    ? recentMonthlyTotals.reduce((total, value) => total + value, 0) / recentMonthlyTotals.length
    : 0

  const activeSubscriptions = subscriptions.filter((subscription) => String(subscription.status || '').toLowerCase() === 'active').length
  const totalSubscriptions = subscriptions.length
  const renewedSubscriptions = subscriptions.filter((subscription) => String(subscription.status || '').toLowerCase() === 'active').length
  const churnedSubscriptions = subscriptions.filter((subscription) => ['expired', 'cancelled'].includes(String(subscription.status || '').toLowerCase())).length
  const renewalRate = totalSubscriptions ? (renewedSubscriptions / totalSubscriptions) * 100 : 0
  const churnRate = totalSubscriptions ? (churnedSubscriptions / totalSubscriptions) * 100 : 0
  const currentMonthPayments = monthlyGroups.get(currentMonthKey) || []
  const activeCurrentEntries = recurringEntries.filter((entry) => isEntryActiveInMonth(entry, currentMonthKey))
  const mrr = sum(activeCurrentEntries, (entry) => Number(entry.monthlyValue || 0))
  const arr = mrr * 12

  records.push({
    metricType: 'mrr',
    periodType: 'snapshot',
    periodKey: currentMonthKey,
    metricValue: mrr,
    amount: mrr,
    status: 'active',
    currency: 'INR',
    recordedAt: now,
    sourceUpdatedAt: now,
    metadata: {
      source: 'companies_subscriptions',
      activeSubscriptions,
      activeCompanies: activeCurrentEntries.length,
      paymentCount: currentMonthPayments.length,
      bookedRevenue: sum(currentMonthPayments, (payment) => Number(payment.amount || 0))
    }
  })

  records.push({
    metricType: 'arr',
    periodType: 'snapshot',
    periodKey: String(currentYear),
    metricValue: arr,
    amount: arr,
    status: 'active',
    currency: 'INR',
    recordedAt: now,
    sourceUpdatedAt: now,
    metadata: {
      source: 'companies_subscriptions',
      basedOnMonthlyRevenue: mrr,
      activeCompanies: activeCurrentEntries.length
    }
  })

  records.push({
    metricType: 'forecast',
    periodType: 'snapshot',
    periodKey: `${currentYear}-${String(now.getMonth() + 1).padStart(2, '0')}`,
    metricValue: forecast,
    amount: forecast,
    status: 'active',
    currency: 'INR',
    recordedAt: now,
    sourceUpdatedAt: now,
    metadata: { source: 'companies_subscriptions_payments', recentMonths: forecastMonthKeys }
  })

  records.push({
    metricType: 'renewal_rate',
    periodType: 'snapshot',
    periodKey: String(currentYear),
    metricValue: Number(renewalRate.toFixed(2)),
    amount: 0,
    status: 'active',
    currency: 'INR',
    recordedAt: now,
    sourceUpdatedAt: now,
    metadata: {
      activeSubscriptions,
      totalSubscriptions,
      renewedSubscriptions
    }
  })

  records.push({
    metricType: 'churn_rate',
    periodType: 'snapshot',
    periodKey: String(currentYear),
    metricValue: Number(churnRate.toFixed(2)),
    amount: 0,
    status: 'active',
    currency: 'INR',
    recordedAt: now,
    sourceUpdatedAt: now,
    metadata: {
      churnedSubscriptions,
      totalSubscriptions
    }
  })

  const planGroups = groupBy(activeCurrentEntries, (entry) => entry.planName || 'Unassigned')
  const paymentsByPlan = groupBy(currentMonthPayments, (payment) => {
    const invoice = payment.invoice || null
    const subscription = invoice?.subscription || null
    return getPlanNameFromSubscription(subscription) || payment.company?.plan || 'Unassigned'
  })
  for (const [planName, group] of planGroups.entries()) {
    const paymentsForPlan = paymentsByPlan.get(planName) || []
    const total = sum(group, (entry) => Number(entry.monthlyValue || 0))
    records.push({
      metricType: 'revenue_by_plan',
      periodType: 'snapshot',
      periodKey: String(currentYear),
      planName,
      metricValue: total,
      amount: total,
      status: 'active',
      currency: group[0]?.currency || 'INR',
      recordedAt: now,
      sourceUpdatedAt: getLatestSourceDate(...group.map((entry) => entry.sourceUpdatedAt)),
      metadata: {
        source: 'companies_subscriptions',
        companyCount: group.length,
        paymentCount: paymentsForPlan.length,
        bookedRevenue: sum(paymentsForPlan, (payment) => Number(payment.amount || 0))
      }
    })
  }

  const currentPaymentsByCompany = sumPaymentsByCompany(currentMonthPayments)
  for (const entry of activeCurrentEntries) {
    const paid = currentPaymentsByCompany.get(entry.companyId)
    const total = Math.max(Number(paid?.total || 0), Number(entry.monthlyValue || 0))
    records.push({
      metricType: 'top_paying_customer',
      periodType: 'snapshot',
      periodKey: String(currentYear),
      company: mongoose.Types.ObjectId.isValid(entry.companyId) ? new mongoose.Types.ObjectId(entry.companyId) : null,
      companyName: entry.companyName || '',
      metricValue: total,
      amount: total,
      status: 'active',
      currency: entry.currency || 'INR',
      recordedAt: now,
      sourceUpdatedAt: getLatestSourceDate(entry.sourceUpdatedAt, paid?.latestDate),
      metadata: {
        source: 'companies_subscriptions',
        planName: entry.planName,
        paymentCount: paid?.count || 0,
        bookedRevenue: paid?.total || 0,
        recurringExpectedRevenue: entry.monthlyValue
      }
    })
    currentPaymentsByCompany.delete(entry.companyId)
  }

  for (const [companyId, paid] of currentPaymentsByCompany.entries()) {
    records.push({
      metricType: 'top_paying_customer',
      periodType: 'snapshot',
      periodKey: String(currentYear),
      company: mongoose.Types.ObjectId.isValid(companyId) ? new mongoose.Types.ObjectId(companyId) : null,
      companyName: paid.companyName || '',
      metricValue: paid.total,
      amount: paid.total,
      status: 'active',
      currency: paid.currency || 'INR',
      recordedAt: now,
      sourceUpdatedAt: paid.latestDate || now,
      metadata: {
        source: 'payments',
        paymentCount: paid.count,
        bookedRevenue: paid.total
      }
    })
  }

  return records
}

const refreshAnalyticsFromBilling = async () => {
  const [payments, subscriptions, companies, invoices, plans] = await Promise.all([
    Payment.find({}).populate('company').populate({ path: 'invoice', populate: { path: 'subscription', populate: ['plan', 'customPlan', 'company'] } }).sort({ createdAt: 1 }),
    Subscription.find({}).populate('company').populate('plan').populate('customPlan').sort({ createdAt: 1 }),
    Company.find({}).sort({ createdAt: 1 }),
    Invoice.find({}).populate('company').populate({ path: 'subscription', populate: ['plan', 'customPlan', 'company'] }).sort({ createdAt: 1 }),
    SubscriptionPlan.find({}).sort({ createdAt: 1 })
  ])

  const paymentRecords = payments.map((payment) => createTransactionRecord(payment))
  const summaryRecords = buildSummaryRecords({ payments, subscriptions, companies, invoices, plans })
  const records = [...paymentRecords, ...summaryRecords]

  await RevenueAnalyticsRecord.deleteMany({})
  if (records.length) await RevenueAnalyticsRecord.insertMany(records)
  return records.length
}

const normalizeView = (value) => String(value || 'monthly-revenue').trim().toLowerCase()

let revenueAnalyticsRefreshPromise = null

const ensureRevenueAnalyticsFresh = async () => {
  if (!revenueAnalyticsRefreshPromise) {
    revenueAnalyticsRefreshPromise = refreshAnalyticsFromBilling()
      .finally(() => {
        revenueAnalyticsRefreshPromise = null
      })
  }

  return revenueAnalyticsRefreshPromise
}

export const syncRevenueAnalytics = async () => ensureRevenueAnalyticsFresh()

export const syncRevenueAnalyticsSafely = async () => {
  try {
    return await ensureRevenueAnalyticsFresh()
  } catch (error) {
    console.error('Failed to sync revenue analytics', error)
    return 0
  }
}

export const listRevenueAnalytics = async (query = {}) => {
  const view = normalizeView(query.view || query.metricType)
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.max(1, Number(query.limit) || 10)
  const search = String(query.search || '').trim().toLowerCase()
  const status = String(query.status || 'all').trim().toLowerCase()

  await ensureRevenueAnalyticsFresh()

  const dbQuery = {}
  const viewMap = {
    'monthly-revenue': ['monthly_revenue'],
    'annual-revenue': ['annual_revenue'],
    'mrr-analytics': ['mrr', 'monthly_revenue'],
    'arr-analytics': ['arr', 'annual_revenue'],
    'revenue-forecasting': ['forecast'],
    'renewal-rate': ['renewal_rate'],
    'churn-analytics': ['churn_rate'],
    'revenue-by-plan': ['revenue_by_plan'],
    'top-paying-customers': ['top_paying_customer']
  }

  const metricTypes = viewMap[view] || ['transaction']
  dbQuery.metricType = { $in: metricTypes }
  if (status !== 'all' && metricTypes.includes('transaction')) dbQuery.status = status
  if (search) {
    dbQuery.$or = [
      { periodKey: { $regex: search, $options: 'i' } },
      { transactionRef: { $regex: search, $options: 'i' } },
      { companyName: { $regex: search, $options: 'i' } },
      { invoiceNumber: { $regex: search, $options: 'i' } },
      { planName: { $regex: search, $options: 'i' } },
      { method: { $regex: search, $options: 'i' } }
    ]
  }

  const sort = view === 'annual-revenue' || view === 'arr-analytics' || view === 'revenue-by-plan' || view === 'top-paying-customers'
    ? { metricValue: -1, createdAt: -1 }
    : { recordedAt: -1, createdAt: -1 }

  const [items, total] = await Promise.all([
    RevenueAnalyticsRecord.find(dbQuery).sort(sort).skip((page - 1) * limit).limit(limit),
    RevenueAnalyticsRecord.countDocuments(dbQuery)
  ])

  return {
    items: items.map(toPlain),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  }
}

export const getRevenueAnalyticsSummary = async () => {
  await ensureRevenueAnalyticsFresh()
  const [monthlyRevenue, annualRevenue, mrr, arr, forecast, renewalRate, churnRate] = await Promise.all([
    RevenueAnalyticsRecord.find({ metricType: 'monthly_revenue' }).sort({ periodKey: -1 }).limit(12),
    RevenueAnalyticsRecord.find({ metricType: 'annual_revenue' }).sort({ periodKey: -1 }).limit(5),
    RevenueAnalyticsRecord.findOne({ metricType: 'mrr' }).sort({ createdAt: -1 }),
    RevenueAnalyticsRecord.findOne({ metricType: 'arr' }).sort({ createdAt: -1 }),
    RevenueAnalyticsRecord.findOne({ metricType: 'forecast' }).sort({ createdAt: -1 }),
    RevenueAnalyticsRecord.findOne({ metricType: 'renewal_rate' }).sort({ createdAt: -1 }),
    RevenueAnalyticsRecord.findOne({ metricType: 'churn_rate' }).sort({ createdAt: -1 })
  ])

  return {
    monthlyRevenue: monthlyRevenue.map(toPlain),
    annualRevenue: annualRevenue.map(toPlain),
    mrr: toPlain(mrr),
    arr: toPlain(arr),
    forecast: toPlain(forecast),
    renewalRate: toPlain(renewalRate),
    churnRate: toPlain(churnRate)
  }
}
