# HRMS Backend Blueprint

This repo currently contains a frontend-only HRMS demo. The backend should be introduced as a real API, with the super-admin domain implemented first because the frontend already expects that surface area.

## 1. Goal

Build a secure multi-tenant backend for HRMS with:

- Authentication and role-based access
- Super-admin tenant control
- Company admin management
- Platform dashboard and analytics
- Support, audit, AI, billing, integrations, backups, reports, and settings

## 2. Canonical Roles

Use one role vocabulary across backend and frontend.

- `platform_admin` for super admin
- `admin` for company admin
- `hr`
- `manager`
- `employee`

Do not keep both `platform_admin` and `superadmin` as separate backend roles. Treat `superadmin` only as a legacy alias if needed during migration.

## 3. Suggested Backend Stack

Recommended baseline:

- Node.js
- Express or NestJS
- PostgreSQL
- Prisma or TypeORM
- JWT access + refresh tokens
- Zod or Joi validation
- Multer or cloud storage for uploads

If you want faster structure and fewer architecture decisions, NestJS is a strong choice. If you want simpler startup and full control, Express is fine.

## 4. Core Backend Domains

### 4.1 Authentication

Required behavior:

- Login with email or admin ID
- Session bootstrap with `/auth/me`
- Logout
- Token refresh
- Password reset / change password
- Role-aware redirects from login response

### 4.2 Multi-Tenant Core

The backend must support:

- Companies / tenants
- Branches
- Company branding
- Company domain setup
- Company storage usage
- Company activity logs
- Company suspension and reactivation

### 4.3 Admin Management

Backend should support:

- Admin list
- Create / edit / delete admin
- Assign admin to companies
- Reset admin password
- Lock / unlock / suspend / activate admin accounts
- Admin activity tracking

### 4.4 Subscription & Billing

Backend should support:

- Plans
- Subscriptions
- Invoices
- Payments
- Coupons
- Add-ons
- Upgrade / downgrade
- Auto-renewal
- Billing history

### 4.5 Dashboard & Overview

Backend should provide:

- Platform stats
- Total companies
- Active users
- Active subscriptions
- Monthly revenue
- Support ticket summary
- System health
- Recent activities
- Platform overview widgets
- Global search

### 4.6 Support Center

Backend should provide:

- Support tickets
- Ticket categories
- Support agents
- Ticket assignment
- SLA updates
- Priority updates
- Ticket resolution
- Ticket messages
- Internal notes

### 4.7 Audit & Security

Backend should provide:

- Audit logs
- Security settings
- Log export
- Login logs
- User activity logs
- Company activity logs
- Admin activity logs
- API logs
- Billing logs
- Device logs
- IP tracking

### 4.8 AI Center

Backend should provide:

- AI insights
- AI settings
- AI usage logs
- Automation rules
- AI feature controls

### 4.9 Backup & Restore

Backend should provide:

- Backup logs
- Run backup
- Restore backup
- Automatic backup scheduling
- Manual backup

### 4.10 Reports

Backend should provide:

- Platform reports
- Revenue reports
- Subscription reports
- Security reports
- Support reports
- Audit exports

### 4.11 Integrations

Backend should support:

- Integration catalog
- Connect / disconnect
- Test integration
- Webhooks
- Third-party service settings

### 4.12 System Settings

Backend should support:

- General settings
- Email settings
- SMS settings
- WhatsApp settings
- Notification templates
- Timezone / currency / locale settings
- Theme and branding
- Maintenance mode
- File upload limits

## 5. Data Model Draft

Start with these core tables/collections.

### Identity

- `users`
- `roles`
- `permissions`
- `sessions`
- `refresh_tokens`

### Tenant

- `companies`
- `branches`
- `company_settings`
- `company_branding`
- `company_domains`
- `company_storage_usage`
- `company_activity_logs`

### Admin Ops

- `admins`
- `admin_assignments`
- `admin_activity_logs`

### Billing

- `plans`
- `subscriptions`
- `invoices`
- `payments`
- `coupons`
- `addons`

### Support

- `support_tickets`
- `support_ticket_messages`
- `support_categories`
- `support_agents`

### Security / Audit

- `audit_logs`
- `security_settings`
- `login_logs`
- `api_logs`
- `device_logs`

### AI / Automation

- `ai_settings`
- `ai_usage_logs`
- `automation_rules`

### Backup / Reports / Integrations

- `backup_logs`
- `report_jobs`
- `integrations`
- `integration_events`

## 6. API Route Map

### Auth

- `POST /auth/login`
- `GET /auth/me`
- `POST /auth/logout`
- `POST /auth/refresh`
- `POST /auth/change-password`

### Super Admin

- `GET /super-admin/dashboard/stats`
- `GET /super-admin/dashboard/overview`
- `GET /super-admin/dashboard/system-health`
- `GET /super-admin/dashboard/recent-activities`
- `GET /super-admin/dashboard/platform-overview`
- `GET /super-admin/search`

- `GET /super-admin/companies`
- `POST /super-admin/companies`
- `GET /super-admin/companies/:id`
- `PUT /super-admin/companies/:id`
- `DELETE /super-admin/companies/:id`
- `PATCH /super-admin/companies/:id/status`
- `POST /super-admin/companies/:id/branches`
- `PUT /super-admin/companies/:id/branches/:branchId`
- `DELETE /super-admin/companies/:id/branches/:branchId`
- `PUT /super-admin/companies/:id/branding`
- `PUT /super-admin/companies/:id/domain`
- `GET /super-admin/companies/:id/activity-logs`

- `GET /super-admin/admins`
- `POST /super-admin/admins`
- `GET /super-admin/admins/:id`
- `PUT /super-admin/admins/:id`
- `DELETE /super-admin/admins/:id`
- `PATCH /super-admin/admins/:id/status`
- `PATCH /super-admin/admins/:id/reset-password`
- `PATCH /super-admin/admins/:id/assign-companies`
- `GET /super-admin/admin-logs/activity`

- `GET /super-admin/subscription-plans`
- `POST /super-admin/subscription-plans`
- `PUT /super-admin/subscription-plans/:id`
- `DELETE /super-admin/subscription-plans/:id`
- `GET /super-admin/subscriptions`
- `POST /super-admin/subscriptions`
- `PUT /super-admin/subscriptions/:id`
- `PATCH /super-admin/subscriptions/:id/upgrade-downgrade`
- `PATCH /super-admin/subscriptions/:id/auto-renewal`
- `GET /super-admin/invoices`
- `POST /super-admin/invoices`
- `POST /super-admin/invoices/generate`
- `PUT /super-admin/invoices/:id`
- `DELETE /super-admin/invoices/:id`
- `GET /super-admin/payments`
- `POST /super-admin/payments`
- `PUT /super-admin/payments/:id`
- `DELETE /super-admin/payments/:id`
- `PATCH /super-admin/payments/:id/refund`
- `GET /super-admin/coupons`
- `POST /super-admin/coupons`
- `PUT /super-admin/coupons/:id`
- `DELETE /super-admin/coupons/:id`
- `GET /super-admin/addons`
- `POST /super-admin/addons`
- `PUT /super-admin/addons/:id`
- `DELETE /super-admin/addons/:id`

- `GET /super-admin/support/tickets`
- `POST /super-admin/support/tickets`
- `PUT /super-admin/support/tickets/:id`
- `PATCH /super-admin/support/tickets/:id/assign`
- `PATCH /super-admin/support/tickets/:id/priority`
- `PATCH /super-admin/support/tickets/:id/sla`
- `PATCH /super-admin/support/tickets/:id/resolve`
- `GET /super-admin/support/tickets/:id/messages`
- `POST /super-admin/support/tickets/:id/messages`
- `POST /super-admin/support/tickets/:id/internal-notes`
- `GET /super-admin/support/categories`
- `POST /super-admin/support/categories`
- `GET /super-admin/support/agents`
- `POST /super-admin/support/agents`

- `GET /super-admin/audit-security/logs`
- `POST /super-admin/audit-security/logs`
- `GET /super-admin/audit-security/logs/export`
- `GET /super-admin/audit-security/settings`
- `PUT /super-admin/audit-security/settings`

- `GET /super-admin/ai/insights`
- `GET /super-admin/ai/settings`
- `PUT /super-admin/ai/settings`
- `GET /super-admin/ai/usage-logs`
- `POST /super-admin/ai/usage-logs`
- `GET /super-admin/ai/automation-rules`
- `POST /super-admin/ai/automation-rules`
- `PUT /super-admin/ai/automation-rules/:id`

- `GET /super-admin/backup/logs`
- `POST /super-admin/backup/run`
- `POST /super-admin/backup/restore`

- `GET /super-admin/reports`
- `POST /super-admin/reports/generate`

- `GET /super-admin/integrations`
- `POST /super-admin/integrations`
- `PUT /super-admin/integrations/:id`
- `PATCH /super-admin/integrations/:id/connect`
- `PATCH /super-admin/integrations/:id/disconnect`
- `POST /super-admin/integrations/:id/test`

- `GET /super-admin/feature-management`
- `PUT /super-admin/feature-management`

- `GET /super-admin/system-settings`
- `PUT /super-admin/system-settings`

## 7. Build Order

### Day 1

- Set up project structure
- Configure database, env, lint, validation, auth middleware
- Implement login, me, logout, refresh
- Define role guards

### Day 2

- Implement companies
- Implement admins
- Implement company assignment and status changes

### Day 3

- Implement dashboard aggregates
- Implement search
- Implement company activity logs
- Implement admin activity logs

### Day 4

- Implement support center
- Implement audit/security settings and logs

### Day 5

- Implement billing and subscription endpoints
- Implement reports and exports

### Day 6

- Implement integrations, feature management, AI, backup/restore, and system settings

### Day 7

- Add tests
- Seed data
- Verify all frontend API contracts
- Add role/tenant authorization hardening

## 8. Important Backend Rules

- Never trust frontend role checks.
- Every company-scoped query must filter by tenant/company ID.
- Every super-admin action must be logged.
- Keep `platform_admin` as the canonical backend role.
- Return stable response shapes because the frontend currently expects `{ data }`, `{ items }`, or `{ item }` in different places.

## 9. Recommended First Implementation

Start with:

1. `auth`
2. `users/admins`
3. `companies`
4. `dashboard`

That sequence will unblock the super-admin shell fastest and create the right foundation for the rest of the HRMS modules.
