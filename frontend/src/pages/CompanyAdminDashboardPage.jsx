import { useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import {
  Building2,
  CalendarCheck2,
  CalendarClock,
  RefreshCw,
  UserCog,
  UserRound,
  Users,
  Wallet
} from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import DataTable from '../components/ui/DataTable'
import Button from '../components/ui/Button'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import EmptyState from '../components/ui/EmptyState'
import { getCompanyAdminDashboard } from '../api/dashboardApi'

const formatCurrency = (value) => Number(value || 0).toLocaleString('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0
})

const chartTooltipStyle = {
  background: 'rgba(255,255,255,0.98)',
  border: '1px solid rgba(157, 176, 236, 0.38)',
  borderRadius: 14,
  boxShadow: '0 14px 30px rgba(54, 72, 126, 0.16)'
}

const departmentColors = ['#5b63ff', '#22c55e', '#0ea5e9', '#f59e0b', '#f97316', '#ec4899']

function CompanyAdminDashboardPage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dashboard, setDashboard] = useState(null)

  const loadDashboard = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await getCompanyAdminDashboard()
      const payload = response?.data || response
      setDashboard(payload || null)
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  const cards = useMemo(() => {
    const data = dashboard

    return [
      { title: 'Total Employees', value: String(data?.totalEmployees ?? 0), trend: 'Company workforce', icon: UserRound, trendTone: 'success' },
      { title: 'Total HR', value: String(data?.totalHR ?? 0), trend: 'HR operations team', icon: Users, trendTone: 'info' },
      { title: 'Total Managers', value: String(data?.totalManagers ?? 0), trend: 'Team leadership count', icon: UserCog, trendTone: 'info' },
      { title: 'Departments', value: String(data?.totalDepartments ?? 0), trend: 'Organizational units', icon: Building2, trendTone: 'info' },
      { title: 'Today Attendance', value: `${data?.todayAttendance?.present ?? data?.presentToday ?? 0}/${data?.todayAttendance?.total ?? data?.totalEmployees ?? 0}`, trend: `${data?.todayAttendance?.absent ?? data?.absentToday ?? 0} absent`, icon: CalendarCheck2, trendTone: 'success' },
      { title: 'Pending Leaves', value: String(data?.pendingLeaves ?? 0), trend: `${data?.approvedLeaves ?? 0} approved`, icon: CalendarClock, trendTone: 'warning' },
      { title: 'Payroll Summary', value: formatCurrency(data?.monthlyPayroll ?? 0), trend: `${data?.rejectedLeaves ?? 0} rejected leaves`, icon: Wallet, trendTone: 'warning' }
    ]
  }, [dashboard])

  const attendanceChartData = dashboard?.attendanceChartData || []
  const payrollChartData = dashboard?.payrollChartData || []
  const departmentWiseEmployees = dashboard?.departmentWiseEmployees || []

  const attendanceTrendData = useMemo(
    () => attendanceChartData.slice(-7).map((item) => ({
      date: item.date || '-',
      present: Number(item.present || 0),
      absent: Number(item.absent || 0),
      total: Number(item.present || 0) + Number(item.absent || 0)
    })),
    [attendanceChartData]
  )

  const payrollTrendData = useMemo(
    () => payrollChartData.slice(-6).map((item) => ({
      month: item.month || '-',
      total: Number(item.total || 0)
    })),
    [payrollChartData]
  )

  const departmentChartData = useMemo(
    () => departmentWiseEmployees
      .map((item, index) => ({
        name: item.department || 'Unknown',
        value: Number(item.totalEmployees || 0),
        color: departmentColors[index % departmentColors.length]
      }))
      .filter((item) => item.value > 0)
      .slice(0, 6),
    [departmentWiseEmployees]
  )

  const attendanceSummary = useMemo(() => {
    const aggregate = attendanceTrendData.reduce((acc, item) => {
      acc.present += item.present
      acc.absent += item.absent
      acc.total += item.total
      return acc
    }, { present: 0, absent: 0, total: 0 })
    const rate = aggregate.total > 0 ? Math.round((aggregate.present / aggregate.total) * 100) : 0
    return { ...aggregate, rate }
  }, [attendanceTrendData])

  const payrollSummary = useMemo(() => {
    const aggregate = payrollTrendData.reduce((sum, item) => sum + Number(item.total || 0), 0)
    const peak = payrollTrendData.reduce((max, item) => Math.max(max, Number(item.total || 0)), 0)
    return { aggregate, peak }
  }, [payrollTrendData])

  const departmentSummary = useMemo(() => {
    const total = departmentChartData.reduce((sum, item) => sum + Number(item.value || 0), 0)
    const top = departmentChartData[0] || null
    return { total, top }
  }, [departmentChartData])

  const recentEmployees = (dashboard?.recentEmployees || []).map((item, index) => ({
    id: item._id || `emp-${index}`,
    name: item.name || '-',
    email: item.email || '-',
    status: item.status || 'active',
    joined: item.joiningDate ? String(item.joiningDate).slice(0, 10) : (item.createdAt ? String(item.createdAt).slice(0, 10) : '-')
  }))

  const recentLeaveRequests = (dashboard?.recentLeaveRequests || []).map((item, index) => ({
    id: item.id || `leave-${index}`,
    employee: item.employeeName || '-',
    type: item.type || '-',
    status: item.status || 'pending',
    period: `${item.fromDate ? String(item.fromDate).slice(0, 10) : '-'} to ${item.toDate ? String(item.toDate).slice(0, 10) : '-'}`
  }))

  const profile = dashboard?.companyProfileSummary || null
  const alerts = dashboard?.alerts || []

  const companySummaryRows = profile ? [
    { id: 'cname', field: 'Company', value: profile.companyName || '-' },
    { id: 'ccode', field: 'Code', value: profile.companyCode || '-' },
    { id: 'cplan', field: 'Plan', value: profile.plan || '-' },
    { id: 'cstatus', field: 'Status', value: profile.status || '-' },
    { id: 'ctimezone', field: 'Timezone', value: profile.timezone || '-' },
    { id: 'ccurrency', field: 'Currency', value: profile.currency || '-' },
    { id: 'clocation', field: 'Location', value: profile.location || '-' },
    { id: 'climit', field: 'Employee Limit', value: String(profile.employeeLimit ?? '-') }
  ] : []

  const alertRows = alerts.map((item, index) => ({
    id: item.id || `alert-${index}`,
    severity: item.severity || 'info',
    title: item.title || 'Notification',
    message: item.message || '-'
  }))

  const employeeColumns = [
    { key: 'name', label: 'Employee' },
    { key: 'email', label: 'Email' },
    { key: 'status', label: 'Status' },
    { key: 'joined', label: 'Joined' }
  ]

  const leaveColumns = [
    { key: 'employee', label: 'Employee' },
    { key: 'type', label: 'Type' },
    { key: 'status', label: 'Status' },
    { key: 'period', label: 'Period', sortable: false }
  ]

  const companySummaryColumns = [
    { key: 'field', label: 'Field' },
    { key: 'value', label: 'Value', sortable: false }
  ]

  const alertsColumns = [
    { key: 'severity', label: 'Severity' },
    { key: 'title', label: 'Alert' },
    { key: 'message', label: 'Message', sortable: false }
  ]

  const noDashboardData = !loading
    && !error
    && !!dashboard
    && Number(dashboard.totalEmployees ?? 0) === 0
    && Number(dashboard.totalHR ?? 0) === 0
    && Number(dashboard.totalManagers ?? 0) === 0
    && Number(dashboard.totalDepartments ?? 0) === 0
    && Number(dashboard.presentToday ?? 0) === 0
    && Number(dashboard.pendingLeaves ?? 0) === 0
    && Number(dashboard.monthlyPayroll ?? 0) === 0
    && (dashboard.recentEmployees || []).length === 0
    && (dashboard.recentLeaveRequests || []).length === 0

  return (
    <section className="section-layout dashboard-premium">
      <PageHeader
        title="Company Dashboard"
        breadcrumb={['Company Admin', 'Dashboard']}
        primaryActionLabel=""
      />

      <div className="panel dashboard-header-actions">
        <div className="header-tagline">
          <h3>Operational Overview</h3>
        </div>
        <div className="actions-row">
          <Button variant="ghost" onClick={loadDashboard}><RefreshCw size={14} /> Refresh</Button>
        </div>
      </div>

      {error ? (
        <div className="panel dashboard-error-card">
          <div>
            <h4>Unable to load dashboard</h4>
            <p>{error}</p>
          </div>
          <Button variant="ghost" onClick={loadDashboard}>Retry</Button>
        </div>
      ) : null}

      {loading ? <LoadingSkeleton rows={8} /> : (
        <div className="stats-grid premium-stats-grid">
          {cards.map((item) => <StatCard key={item.title} {...item} />)}
        </div>
      )}

      {noDashboardData ? (
        <div className="panel">
          <EmptyState title="No dashboard data" description="No records found for this company yet." />
        </div>
      ) : null}

      <div className="company-insights-stack">
        <article className="panel company-chart-card company-chart-card--wide">
          <div className="panel-head company-chart-head">
            <div>
              <h3>Attendance Health</h3>
              <p>Present vs absent movement across the last 7 days.</p>
            </div>
            <span className="company-chart-badge">
              {attendanceSummary.rate}% average attendance
            </span>
          </div>
          {loading ? <LoadingSkeleton rows={4} /> : attendanceTrendData.length === 0 ? (
            <EmptyState title="No attendance data" description="Attendance entries will appear here once records are marked." />
          ) : (
            <>
              <div className="company-chart-canvas company-chart-canvas--wide">
                <ResponsiveContainer width="100%" height="100%" minWidth={240} minHeight={240}>
                  <AreaChart data={attendanceTrendData}>
                    <defs>
                      <linearGradient id="attPresent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.62} />
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0.08} />
                      </linearGradient>
                      <linearGradient id="attAbsent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ef4444" stopOpacity={0.36} />
                        <stop offset="100%" stopColor="#ef4444" stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(77, 98, 161, 0.12)" strokeDasharray="4 4" />
                    <XAxis dataKey="date" tick={{ fill: '#4a5f95', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#4a5f95', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Area type="monotone" dataKey="present" name="Present" stroke="#10b981" fill="url(#attPresent)" strokeWidth={3} />
                    <Area type="monotone" dataKey="absent" name="Absent" stroke="#ef4444" fill="url(#attAbsent)" strokeWidth={2.4} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="company-chart-metrics">
                <div className="company-chart-metric">
                  <span>Present</span>
                  <strong>{attendanceSummary.present}</strong>
                </div>
                <div className="company-chart-metric">
                  <span>Absent</span>
                  <strong>{attendanceSummary.absent}</strong>
                </div>
                <div className="company-chart-metric">
                  <span>Rate</span>
                  <strong>{attendanceSummary.rate}%</strong>
                </div>
              </div>
            </>
          )}
        </article>

        <div className="company-chart-row">
          <article className="panel company-chart-card">
            <div className="panel-head company-chart-head">
              <div>
                <h3>Payroll Flow</h3>
                <p>Monthly payout trend for the current payroll cycle.</p>
              </div>
              <span className="company-chart-badge">{formatCurrency(dashboard?.monthlyPayroll || 0)}</span>
            </div>
            {loading ? <LoadingSkeleton rows={4} /> : payrollTrendData.length === 0 ? (
              <EmptyState title="No payroll data" description="Payroll chart data will appear once salary records are available." />
            ) : (
              <>
                <div className="company-chart-canvas">
                  <ResponsiveContainer width="100%" height="100%" minWidth={240} minHeight={240}>
                    <BarChart data={payrollTrendData}>
                      <defs>
                        <linearGradient id="payrollBar" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#6c63ff" stopOpacity={0.92} />
                          <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.5} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(77, 98, 161, 0.12)" strokeDasharray="4 4" />
                      <XAxis dataKey="month" tick={{ fill: '#4a5f95', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#4a5f95', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => formatCurrency(value)} />
                      <Bar dataKey="total" name="Payroll" fill="url(#payrollBar)" radius={[12, 12, 0, 0]} barSize={30} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="company-chart-metrics">
                  <div className="company-chart-metric">
                    <span>Current total</span>
                    <strong>{formatCurrency(payrollSummary.aggregate)}</strong>
                  </div>
                  <div className="company-chart-metric">
                    <span>Peak month</span>
                    <strong>{formatCurrency(payrollSummary.peak)}</strong>
                  </div>
                </div>
              </>
            )}
          </article>

          <article className="panel company-chart-card">
            <div className="panel-head company-chart-head">
              <div>
                <h3>Department Mix</h3>
                <p>Headcount spread across the company structure.</p>
              </div>
              <span className="company-chart-badge">{departmentSummary.total} employees</span>
            </div>
            {loading ? <LoadingSkeleton rows={4} /> : departmentChartData.length === 0 ? (
              <EmptyState title="No department data" description="Department distribution will appear once employee assignments are available." />
            ) : (
              <>
                <div className="company-chart-canvas company-chart-canvas--pie">
                  <ResponsiveContainer width="100%" height="100%" minWidth={240} minHeight={240}>
                    <PieChart>
                      <Pie
                        data={departmentChartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={54}
                        outerRadius={88}
                        paddingAngle={3}
                        stroke="rgba(255,255,255,0.82)"
                        strokeWidth={2}
                      >
                        {departmentChartData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                      </Pie>
                      <Tooltip contentStyle={chartTooltipStyle} formatter={(value, name, props) => [value, props?.payload?.name || name]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="company-department-legend">
                  {departmentChartData.map((item) => (
                    <div key={item.name} className="company-legend-item">
                      <span className="company-legend-swatch" style={{ background: item.color }} />
                      <div>
                        <strong>{item.name}</strong>
                        <p>{item.value} employees</p>
                      </div>
                    </div>
                  ))}
                </div>
                {departmentSummary.top ? (
                  <div className="company-chart-metrics">
                    <div className="company-chart-metric">
                      <span>Largest team</span>
                      <strong>{departmentSummary.top.name}</strong>
                    </div>
                    <div className="company-chart-metric">
                      <span>Team count</span>
                      <strong>{departmentChartData.length}</strong>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </article>
        </div>
      </div>

      <div className="dashboard-main-grid">
        <article className="panel">
          <div className="panel-head"><h3>Recent Employees</h3></div>
          {loading ? <LoadingSkeleton rows={4} /> : (
            <DataTable
              columns={employeeColumns}
              rows={recentEmployees}
              showActions={false}
              emptyTitle="No employees yet"
              emptyDescription="Newly added employees will appear here."
            />
          )}
        </article>

        <article className="panel">
          <div className="panel-head"><h3>Recent Leave Requests</h3></div>
          {loading ? <LoadingSkeleton rows={4} /> : (
            <DataTable
              columns={leaveColumns}
              rows={recentLeaveRequests}
              showActions={false}
              emptyTitle="No leave requests"
              emptyDescription="Recent leave requests will appear here."
            />
          )}
        </article>
      </div>

      <div className="dashboard-main-grid">
        <article className="panel">
          <div className="panel-head"><h3>Company Profile Summary</h3></div>
          {loading ? <LoadingSkeleton rows={4} /> : (
            <DataTable
              columns={companySummaryColumns}
              rows={companySummaryRows}
              showActions={false}
              emptyTitle="No company profile data"
              emptyDescription="Company profile details will appear once configured."
            />
          )}
        </article>

        <article className="panel">
          <div className="panel-head"><h3>Alerts/Notifications</h3></div>
          {loading ? <LoadingSkeleton rows={4} /> : (
            <DataTable
              columns={alertsColumns}
              rows={alertRows}
              showActions={false}
              emptyTitle="No alerts"
              emptyDescription="All key operational checks are currently clear."
            />
          )}
        </article>
      </div>
    </section>
  )
}

export default CompanyAdminDashboardPage
