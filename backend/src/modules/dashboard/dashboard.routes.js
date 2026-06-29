import { Router } from 'express'
import { authRequired, allowRoles } from '../../middleware/authMiddleware.js'
import { tenantRequired } from '../../middleware/tenantMiddleware.js'
import {
  createDashboardWidgetHandler,
  createPlatformOverviewHandler,
  deleteActivityHandler,
  deleteDashboardWidgetHandler,
  deletePlatformOverviewHandler,
  getActiveSubscriptionsHandler,
  getActiveUsersHandler,
  getCompanyAdminDashboardHandler,
  getDashboardWidgetByIdHandler,
  getEmployeeDashboardHandler,
  getHrDashboardHandler,
  getManagerDashboardHandler,
  getManagerRecentActivitiesHandler,
  getMonthlyRevenueHandler,
  getPlatformOverviewByIdHandler,
  getPremiumCrmOverviewHandler,
  getSuperAdminOverviewHandler,
  getSuperAdminStatsHandler,
  getSupportTicketSummaryHandler,
  getSystemHealthHandler,
  getTotalCompaniesHandler,
  globalSearchHandler,
  listActivitiesHandler,
  listDashboardWidgetsHandler,
  listPlatformOverviewHandler,
  runHealthCheckHandler,
  updateActivityHandler,
  updateDashboardWidgetHandler,
  updatePlatformOverviewHandler
} from './dashboard.controller.js'

export const superAdminDashboardRoutes = Router()
superAdminDashboardRoutes.use(authRequired)
superAdminDashboardRoutes.use(allowRoles(['platform_admin', 'superadmin']))
superAdminDashboardRoutes.get('/stats', getSuperAdminStatsHandler)
superAdminDashboardRoutes.get('/overview', getSuperAdminOverviewHandler)
superAdminDashboardRoutes.get('/total-companies', getTotalCompaniesHandler)
superAdminDashboardRoutes.get('/active-users', getActiveUsersHandler)
superAdminDashboardRoutes.get('/active-subscriptions', getActiveSubscriptionsHandler)
superAdminDashboardRoutes.get('/monthly-revenue', getMonthlyRevenueHandler)
superAdminDashboardRoutes.get('/support-ticket-summary', getSupportTicketSummaryHandler)
superAdminDashboardRoutes.get('/system-health', getSystemHealthHandler)
superAdminDashboardRoutes.post('/system-health/run-check', runHealthCheckHandler)
superAdminDashboardRoutes.get('/recent-activities', listActivitiesHandler)
superAdminDashboardRoutes.put('/recent-activities/:id', updateActivityHandler)
superAdminDashboardRoutes.delete('/recent-activities/:id', deleteActivityHandler)
superAdminDashboardRoutes.get('/platform-overview', listPlatformOverviewHandler)
superAdminDashboardRoutes.post('/platform-overview', createPlatformOverviewHandler)
superAdminDashboardRoutes.get('/platform-overview/:id', getPlatformOverviewByIdHandler)
superAdminDashboardRoutes.put('/platform-overview/:id', updatePlatformOverviewHandler)
superAdminDashboardRoutes.delete('/platform-overview/:id', deletePlatformOverviewHandler)
superAdminDashboardRoutes.get('/widgets/:sectionKey', listDashboardWidgetsHandler)
superAdminDashboardRoutes.post('/widgets/:sectionKey', createDashboardWidgetHandler)
superAdminDashboardRoutes.get('/widgets/:sectionKey/:id', getDashboardWidgetByIdHandler)
superAdminDashboardRoutes.put('/widgets/:sectionKey/:id', updateDashboardWidgetHandler)
superAdminDashboardRoutes.delete('/widgets/:sectionKey/:id', deleteDashboardWidgetHandler)
superAdminDashboardRoutes.get('/premium-crm', getPremiumCrmOverviewHandler)

export const superAdminSearchRoutes = Router()
superAdminSearchRoutes.use(authRequired)
superAdminSearchRoutes.use(allowRoles(['platform_admin', 'superadmin']))
superAdminSearchRoutes.get('/', globalSearchHandler)

export const companyAdminDashboardRoutes = Router()
companyAdminDashboardRoutes.use(authRequired)
companyAdminDashboardRoutes.use(allowRoles(['admin']))
companyAdminDashboardRoutes.use(tenantRequired)
companyAdminDashboardRoutes.get('/', getCompanyAdminDashboardHandler)

export const hrDashboardRoutes = Router()
hrDashboardRoutes.use(authRequired)
hrDashboardRoutes.use(allowRoles(['hr']))
hrDashboardRoutes.use(tenantRequired)
hrDashboardRoutes.get('/', getHrDashboardHandler)

export const managerDashboardRoutes = Router()
managerDashboardRoutes.use(authRequired)
managerDashboardRoutes.use(allowRoles(['manager']))
managerDashboardRoutes.use(tenantRequired)
managerDashboardRoutes.get('/', getManagerDashboardHandler)
managerDashboardRoutes.get('/recent-activities', getManagerRecentActivitiesHandler)

export const employeeDashboardRoutes = Router()
employeeDashboardRoutes.use(authRequired)
employeeDashboardRoutes.use(allowRoles(['employee']))
employeeDashboardRoutes.use(tenantRequired)
employeeDashboardRoutes.get('/', getEmployeeDashboardHandler)
