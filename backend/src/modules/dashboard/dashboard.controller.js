import * as dashboardService from './dashboard.service.js'

const actorFromRequest = (req) => ({
  userId: req.user?.id,
  actorName: req.user?.name,
  actorEmail: req.user?.email,
  actorRole: req.user?.role
})

const requestMeta = (req) => ({
  ip: req.ip || req.headers['x-forwarded-for'] || '',
  userAgent: req.headers['user-agent'] || ''
})

export const getSuperAdminOverviewHandler = async (_req, res, next) => {
  try {
    res.json({ data: await dashboardService.getSuperAdminOverview() })
  } catch (error) {
    next(error)
  }
}

export const getSuperAdminStatsHandler = async (_req, res, next) => {
  try {
    res.json({ data: await dashboardService.getSuperAdminStats() })
  } catch (error) {
    next(error)
  }
}

export const globalSearchHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.globalSearch(req.query.q))
  } catch (error) {
    next(error)
  }
}

export const getTotalCompaniesHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.getTotalCompanies(req.query) })
  } catch (error) {
    next(error)
  }
}

export const getActiveUsersHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.getActiveUsers(req.query) })
  } catch (error) {
    next(error)
  }
}

export const getActiveSubscriptionsHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.getActiveSubscriptions(req.query) })
  } catch (error) {
    next(error)
  }
}

export const getMonthlyRevenueHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.getMonthlyRevenue(req.query) })
  } catch (error) {
    next(error)
  }
}

export const getSupportTicketSummaryHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.getSupportTicketSummary(req.query) })
  } catch (error) {
    next(error)
  }
}

export const getSystemHealthHandler = async (_req, res, next) => {
  try {
    res.json({ data: await dashboardService.getSystemHealth() })
  } catch (error) {
    next(error)
  }
}

export const runHealthCheckHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.runHealthCheck(actorFromRequest(req), requestMeta(req)), message: 'Health check completed' })
  } catch (error) {
    next(error)
  }
}

export const listActivitiesHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.listActivities(req.query) })
  } catch (error) {
    next(error)
  }
}

export const updateActivityHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.updateActivity(req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const deleteActivityHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.deleteActivity(req.params.id))
  } catch (error) {
    next(error)
  }
}

export const listPlatformOverviewHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.listPlatformOverview(req.query))
  } catch (error) {
    next(error)
  }
}

export const createPlatformOverviewHandler = async (req, res, next) => {
  try {
    res.status(201).json(await dashboardService.createPlatformOverview(req.body))
  } catch (error) {
    next(error)
  }
}

export const getPlatformOverviewByIdHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.getPlatformOverviewById(req.params.id))
  } catch (error) {
    next(error)
  }
}

export const updatePlatformOverviewHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.updatePlatformOverview(req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const deletePlatformOverviewHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.deletePlatformOverview(req.params.id))
  } catch (error) {
    next(error)
  }
}

export const listDashboardWidgetsHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.listDashboardWidgets(req.params.sectionKey, req.query))
  } catch (error) {
    next(error)
  }
}

export const createDashboardWidgetHandler = async (req, res, next) => {
  try {
    res.status(201).json(await dashboardService.createDashboardWidget(req.params.sectionKey, req.body))
  } catch (error) {
    next(error)
  }
}

export const getDashboardWidgetByIdHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.getDashboardWidgetById(req.params.sectionKey, req.params.id))
  } catch (error) {
    next(error)
  }
}

export const updateDashboardWidgetHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.updateDashboardWidget(req.params.sectionKey, req.params.id, req.body))
  } catch (error) {
    next(error)
  }
}

export const deleteDashboardWidgetHandler = async (req, res, next) => {
  try {
    res.json(await dashboardService.deleteDashboardWidget(req.params.sectionKey, req.params.id))
  } catch (error) {
    next(error)
  }
}

export const getPremiumCrmOverviewHandler = async (_req, res, next) => {
  try {
    res.json({ data: await dashboardService.getPremiumCrmOverview() })
  } catch (error) {
    next(error)
  }
}

export const getCompanyAdminDashboardHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.getCompanyAdminDashboard(req.user.id, { company: req.company, tenantDb: req.tenantDb }) })
  } catch (error) {
    next(error)
  }
}

export const getHrDashboardHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.getHrDashboard(req.user.id, { company: req.company, tenantDb: req.tenantDb }) })
  } catch (error) {
    next(error)
  }
}

export const getManagerDashboardHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.getManagerDashboard(req.user.id, { company: req.company, tenantDb: req.tenantDb }) })
  } catch (error) {
    next(error)
  }
}

export const getManagerRecentActivitiesHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.getManagerRecentActivities(req.user.id, { company: req.company, tenantDb: req.tenantDb }) })
  } catch (error) {
    next(error)
  }
}

export const getEmployeeDashboardHandler = async (req, res, next) => {
  try {
    res.json({ data: await dashboardService.getEmployeeDashboard(req.user.id, { company: req.company, tenantDb: req.tenantDb }) })
  } catch (error) {
    next(error)
  }
}
