import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { connectMongo } from './config/db.js'
import authRoutes from './modules/auth/auth.routes.js'
import adminRoutes from './modules/admin/admin.routes.js'
import companyRoutes from './modules/company/company.routes.js'
import billingRoutes from './modules/subscription-billing/subscriptionBilling.routes.js'
import revenueAnalyticsRoutes from './modules/revenue-analytics/revenueAnalytics.routes.js'
import featureManagementRoutes from './modules/feature-management/featureManagement.routes.js'
import auditSecurityRoutes from './modules/audit-security/auditSecurity.routes.js'
import aiCenterRoutes from './modules/ai-center/aiCenter.routes.js'
import backupRestoreRoutes from './modules/backup-restore/backupRestore.routes.js'
import reportsRoutes from './modules/reports/reports.routes.js'
import systemSettingsRoutes from './modules/system-settings/systemSettings.routes.js'
import companyAdminRoutes from './modules/company-admin/companyAdmin.routes.js'
import companyReportsRoutes from './modules/company-reports/companyReports.routes.js'
import companySettingsRoutes from './modules/company-settings/companySettings.routes.js'
import performanceRoutes from './modules/performance/performance.routes.js'
import departmentRoutes from './modules/departments/departments.routes.js'
import employeeRoutes from './modules/employees/employees.routes.js'
import leaveRoutes from './modules/leaves/leaves.routes.js'
import attendanceRoutes from './modules/attendance/attendance.routes.js'
import managerRoutes from './modules/managers/managers.routes.js'
import managerTeamRoutes from './modules/managers/managerTeam.routes.js'
import feedbackRoutes from './modules/feedback/feedback.routes.js'
import {
  companyAdminDashboardRoutes,
  employeeDashboardRoutes,
  hrDashboardRoutes,
  managerDashboardRoutes,
  superAdminDashboardRoutes,
  superAdminSearchRoutes
} from './modules/dashboard/dashboard.routes.js'
import { systemMaintenanceGuard } from './modules/system-settings/systemSettings.service.js'

export const createApp = () => {
  const app = express()
  const defaultOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173']
  const allowedOrigins = new Set(
    String(process.env.CORS_ORIGIN || defaultOrigins.join(','))
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
  )
  defaultOrigins.forEach((origin) => allowedOrigins.add(origin))

  app.use(helmet())
  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true)
        return
      }

      callback(new Error(`CORS blocked for origin: ${origin}`))
    },
    credentials: true,
    exposedHeaders: ['Content-Disposition']
  }))
  app.use(express.json())
  app.use(morgan('dev'))

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'hrms-backend', time: new Date().toISOString() })
  })

  app.use(systemMaintenanceGuard)

  app.use('/auth', authRoutes)
  app.use('/api/auth', authRoutes)
  app.use('/super-admin/admins', adminRoutes)
  app.use('/api/super-admin/admins', adminRoutes)
  app.use('/super-admin/companies', companyRoutes)
  app.use('/api/super-admin/companies', companyRoutes)
  app.use('/super-admin/revenue-analytics', revenueAnalyticsRoutes)
  app.use('/api/super-admin/revenue-analytics', revenueAnalyticsRoutes)
  app.use('/super-admin/feature-management', featureManagementRoutes)
  app.use('/api/super-admin/feature-management', featureManagementRoutes)
  app.use('/super-admin/audit-security', auditSecurityRoutes)
  app.use('/api/super-admin/audit-security', auditSecurityRoutes)
  app.use('/super-admin/ai', aiCenterRoutes)
  app.use('/api/super-admin/ai', aiCenterRoutes)
  app.use('/super-admin/backup', backupRestoreRoutes)
  app.use('/api/super-admin/backup', backupRestoreRoutes)
  app.use('/super-admin/reports', reportsRoutes)
  app.use('/api/super-admin/reports', reportsRoutes)
  app.use('/super-admin/system-settings', systemSettingsRoutes)
  app.use('/api/super-admin/system-settings', systemSettingsRoutes)
  app.use('/super-admin/dashboard', superAdminDashboardRoutes)
  app.use('/api/super-admin/dashboard', superAdminDashboardRoutes)
  app.use('/super-admin/search', superAdminSearchRoutes)
  app.use('/api/super-admin/search', superAdminSearchRoutes)
  app.use('/super-admin', billingRoutes)
  app.use('/api/super-admin', billingRoutes)
  app.use('/admin/performance', performanceRoutes)
  app.use('/api/admin/performance', performanceRoutes)
  app.use('/hr/performance', performanceRoutes)
  app.use('/api/hr/performance', performanceRoutes)
  app.use('/admin/feedback', feedbackRoutes)
  app.use('/api/admin/feedback', feedbackRoutes)
  app.use('/hr/feedback', feedbackRoutes)
  app.use('/api/hr/feedback', feedbackRoutes)
  app.use('/manager/feedback', feedbackRoutes)
  app.use('/api/manager/feedback', feedbackRoutes)
  app.use('/employee/feedback', feedbackRoutes)
  app.use('/api/employee/feedback', feedbackRoutes)
  app.use('/admin/reports', companyReportsRoutes)
  app.use('/api/admin/reports', companyReportsRoutes)
  app.use('/hr/reports', companyReportsRoutes)
  app.use('/api/hr/reports', companyReportsRoutes)
  app.use('/admin/settings', companySettingsRoutes)
  app.use('/api/admin/settings', companySettingsRoutes)
  app.use('/admin', companyAdminRoutes)
  app.use('/api/admin', companyAdminRoutes)
  app.use('/admin/departments', departmentRoutes)
  app.use('/api/admin/departments', departmentRoutes)
  app.use('/hr/departments', departmentRoutes)
  app.use('/api/hr/departments', departmentRoutes)
  app.use('/admin/employees', employeeRoutes)
  app.use('/api/admin/employees', employeeRoutes)
  app.use('/hr/employees', employeeRoutes)
  app.use('/api/hr/employees', employeeRoutes)
  app.use('/admin/leaves', leaveRoutes)
  app.use('/api/admin/leaves', leaveRoutes)
  app.use('/hr/leaves', leaveRoutes)
  app.use('/api/hr/leaves', leaveRoutes)
  app.use('/manager/leaves', leaveRoutes)
  app.use('/api/manager/leaves', leaveRoutes)
  app.use('/employee/leaves', leaveRoutes)
  app.use('/api/employee/leaves', leaveRoutes)
  app.use('/admin/managers', managerRoutes)
  app.use('/api/admin/managers', managerRoutes)
  app.use('/hr/managers', managerRoutes)
  app.use('/api/hr/managers', managerRoutes)
  app.use('/manager/team', managerTeamRoutes)
  app.use('/api/manager/team', managerTeamRoutes)
  app.use('/attendance', attendanceRoutes)
  app.use('/api/attendance', attendanceRoutes)
  app.use('/admin/dashboard', companyAdminDashboardRoutes)
  app.use('/api/admin/dashboard', companyAdminDashboardRoutes)
  app.use('/hr/dashboard', hrDashboardRoutes)
  app.use('/api/hr/dashboard', hrDashboardRoutes)
  app.use('/manager/dashboard', managerDashboardRoutes)
  app.use('/api/manager/dashboard', managerDashboardRoutes)
  app.use('/employee/dashboard', employeeDashboardRoutes)
  app.use('/api/employee/dashboard', employeeDashboardRoutes)

  app.use((req, res) => {
    res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}`})
  })

  app.use((error, _req, res, _next) => {
    const status = error?.statusCode || error?.status || 500
    res.status(status).json({
      message: error?.message || 'Internal server error'
    })
  })

  return app
}

export const initializeApp = async () => {
  await connectMongo()
  return createApp()
}
