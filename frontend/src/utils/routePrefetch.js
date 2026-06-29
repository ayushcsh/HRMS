import { navItems } from '../data/dashboardData'
import { companyAdminNavItems } from '../data/companyAdminData'

const loadedKeys = new Set()

const prefetch = (key, importer) => {
  if (!key || !importer || loadedKeys.has(key)) return
  loadedKeys.add(key)
  Promise.resolve()
    .then(() => importer())
    .catch(() => {
      loadedKeys.delete(key)
    })
}

const superAdminLoaders = {
  'Dashboard': () => import('../pages/DashboardPage'),
  'Admin Management': () => import('../pages/admin/AdminManagementModulePage'),
  'Company Management': () => import('../pages/company/CompanyManagementModulePage'),
  'Subscription & Billing': () => import('../pages/subscription/SubscriptionBillingModulePage'),
  'Revenue & Analytics': () => import('../pages/revenue/RevenueAnalyticsModulePage'),
  'Support Center': () => import('../pages/support/SupportCenterModulePage'),
  'Audit & Security': () => import('../pages/audit-security/AuditSecurityModulePage'),
  'Integrations': () => import('../pages/integrations/IntegrationsModulePage'),
  'AI Center': () => import('../pages/ai-center/AICenterModulePage'),
  'Backup': () => import('../pages/backup/BackupRestoreModulePage'),
  'Reports': () => import('../pages/reports/ReportsModulePage'),
  'System Settings': () => import('../pages/settings/SystemSettingsModulePage'),
  'Feature Management': () => import('../pages/settings/FeatureManagementModulePage'),
  'Notifications': () => import('../pages/notifications/SuperAdminNotificationsPage'),
  'SectionPage': () => import('../pages/sections/SectionPage')
}

const companyAdminLoaders = {
  '/admin/dashboard': () => import('../pages/CompanyAdminDashboardPage'),
  '/admin/hr': () => import('../pages/CompanyAdminHRPage'),
  '/admin/managers': () => import('../pages/CompanyAdminManagersPage'),
  '/admin/employees': () => import('../pages/CompanyAdminEmployeesPage'),
  '/admin/departments': () => import('../pages/CompanyAdminDepartmentsPage'),
  '/admin/attendance': () => import('../pages/CompanyAdminAttendancePage'),
  '/admin/leaves': () => import('../pages/CompanyAdminLeavesPage'),
  '/admin/performance': () => import('../pages/CompanyAdminPerformancePage'),
  '/admin/voice': () => import('../pages/CompanyAdminVoiceCenterPage'),
  '/admin/feedback': () => import('../pages/CompanyAdminVoiceCenterPage'),
  '/admin/complaint-box': () => import('../pages/CompanyAdminVoiceCenterPage'),
  '/admin/grievance': () => import('../pages/CompanyAdminVoiceCenterPage'),
  '/admin/policy': () => import('../pages/CompanyAdminPolicyPage'),
  '/admin/payroll': () => import('../pages/CompanyAdminPayrollPage'),
  '/admin/reports': () => import('../pages/CompanyAdminReportsPage'),
  '/hr/performance': () => import('../pages/HrPerformancePage'),
  '/hr/reports': () => import('../pages/HrReportsPage'),
  '/admin/settings': () => import('../pages/CompanyAdminSettingsPage')
}

export const prefetchSuperAdminPath = (path) => {
  const module = navItems.find((item) => path === item.path || path.startsWith(`${item.path}/`))
  if (!module) return
  prefetch(module.label, superAdminLoaders[module.label] || superAdminLoaders.SectionPage)
  prefetch('SectionPage', superAdminLoaders.SectionPage)
}

export const prefetchCompanyAdminPath = (path) => {
  prefetch(path, companyAdminLoaders[path])
}

export const prefetchSuperAdminAppChunks = () => {
  prefetch('SectionPage', superAdminLoaders.SectionPage)
  navItems.forEach((item) => {
    prefetch(item.label, superAdminLoaders[item.label])
    item.children.forEach((child) => {
      prefetch(child.path, superAdminLoaders[item.label])
    })
  })
  prefetch('Dashboard', superAdminLoaders.Dashboard)
}

export const prefetchCompanyAdminAppChunks = () => {
  companyAdminNavItems.forEach((item) => {
    prefetch(item.path, companyAdminLoaders[item.path])
  })
}
