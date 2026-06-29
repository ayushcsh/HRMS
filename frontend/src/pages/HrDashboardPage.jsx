import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CalendarCheck2, CalendarClock, ClipboardList, Clock3, UserRound, UserCheck, UserMinus, Building2 } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../components/ui/PageHeader'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import EmptyState from '../components/ui/EmptyState'
import StatCard from '../components/ui/StatCard'
import Button from '../components/ui/Button'
import { getHrDashboard } from '../api/hrPortalApi'

const chartTooltipStyle = {
  background: 'var(--panel)',
  border: '1px solid var(--line)',
  borderRadius: 12,
  boxShadow: '0 18px 32px rgba(15, 23, 42, 0.12)'
}

const getGreeting = () => {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function HrDashboardPage() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const isMyDashboard = pathname === '/hr/my-dashboard'
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getHrDashboard()
      setData(res?.data || res || null)
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load HR dashboard')
      setData(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const stats = useMemo(() => ([
    { title: 'Total Employees', value: String(data?.totalEmployees ?? 0), trend: 'Company workforce count', icon: UserRound, trendTone: 'info' },
    { title: 'Present Today', value: String(data?.presentToday ?? 0), trend: 'Attendance status', icon: UserCheck, trendTone: 'success' },
    { title: 'Absent Today', value: String(data?.absentToday ?? 0), trend: 'Needs follow-up', icon: UserMinus, trendTone: 'warning' },
    { title: 'Pending Leaves', value: String(data?.pendingLeaves ?? 0), trend: 'Awaiting review', icon: ClipboardList, trendTone: 'warning' },
    { title: 'Total Departments', value: String(data?.totalDepartments ?? 0), trend: 'Configured units', icon: Building2, trendTone: 'info' }
  ]), [data])

  const leaveBalance = data?.leaveBalance || { casual: 0, sick: 0, earned: 0 }
  const totalLeaveDays = Number(leaveBalance?.casual || 0) + Number(leaveBalance?.sick || 0) + Number(leaveBalance?.earned || 0)
  const primaryAttendance = data?.todayAttendancePreview?.[0] || {}
  const displayName = data?.profile?.name || 'there'
  const displayMonth = data?.currentMonthLabel || new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })
  const myStats = [
    {
      title: 'Attendance',
      value: String(primaryAttendance?.status || 'present').toUpperCase(),
      trend: `Checked in at ${primaryAttendance?.checkIn || '-'}`,
      icon: CalendarCheck2,
      trendTone: primaryAttendance?.status === 'present' ? 'success' : 'warning'
    },
    {
      title: 'Working Hours',
      value: `${Number(primaryAttendance?.workingHours ?? 0).toFixed(1)}h`,
      trend: "Today's progress",
      icon: Clock3,
      trendTone: 'info'
    },
    {
      title: 'Leave Balance',
      value: totalLeaveDays.toFixed(1),
      trend: 'Total leave days',
      icon: CalendarClock,
      trendTone: 'info'
    },
    {
      title: 'Pending Requests',
      value: String(data?.pendingLeaves ?? 0),
      trend: 'Awaiting approval',
      icon: ClipboardList,
      trendTone: 'warning'
    }
  ]
  const calendarRows = [
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    ['29', '30', '1', '2', '3', '4', '5'],
    ['6', '7', '8', '9', '10', '11', '12'],
    ['13', '14', '15', '16', '17', '18', '19'],
    ['20', '21', '22', '23', '24', '25', '26'],
    ['27', '28', '29', '30', '31', '1', '2']
  ]
  const myAnnouncements = Array.isArray(data?.recentActivities) && data.recentActivities.length
    ? data.recentActivities.slice(0, 2).map((item) => ({
        id: item.id,
        title: item.action || 'Announcement',
        message: item.message || '-'
      }))
    : []
  const myHolidays = Array.isArray(data?.upcomingHolidays) && data.upcomingHolidays.length
    ? data.upcomingHolidays
    : []
  const attendanceTrendData = Array.isArray(data?.attendanceTrend) && data.attendanceTrend.length
    ? data.attendanceTrend
    : []
  const attendanceSummary = useMemo(() => {
    const present = attendanceTrendData.reduce((sum, row) => sum + Number(row.present || 0), 0)
    const absent = attendanceTrendData.reduce((sum, row) => sum + Number(row.absent || 0), 0)
    const rate = present + absent > 0 ? Math.round((present / (present + absent)) * 100) : 0
    return { present, absent, rate }
  }, [attendanceTrendData])
  const leaveMixData = [
    { name: 'Casual', value: Number(leaveBalance?.casual || 0), color: '#6366f1' },
    { name: 'Sick', value: Number(leaveBalance?.sick || 0), color: '#38bdf8' },
    { name: 'Earned', value: Number(leaveBalance?.earned || 0), color: '#34d399' }
  ]
  const departmentStrengthData = Array.isArray(data?.departmentStrength) && data.departmentStrength.length
    ? data.departmentStrength
    : []
  const payrollTrendData = Array.isArray(data?.payrollTrend) && data.payrollTrend.length
    ? data.payrollTrend
    : []

  return (
    <section className={`section-layout dashboard-premium ${isMyDashboard ? 'manager-my-dashboard employee-orbit-v2' : 'hr-employee-dashboard-compact'}`}>
      <div className="panel dashboard-switcher-panel">
        <div className="workspace-nav">
          <button
            type="button"
            className={`chip-btn ${isMyDashboard ? 'active' : ''}`}
            onClick={() => navigate('/hr/my-dashboard')}
          >
            My Dashboard
          </button>
          <button
            type="button"
            className={`chip-btn ${!isMyDashboard ? 'active' : ''}`}
            onClick={() => navigate('/hr/dashboard')}
          >
            Team Dashboard
          </button>
        </div>
      </div>

      <PageHeader
        title={isMyDashboard ? 'My Dashboard' : 'Team Dashboard'}
        description="Live HR KPI workspace with attendance, leaves, payroll, and activity tracking."
        breadcrumb={['HR Portal', isMyDashboard ? 'My Dashboard' : 'Team Dashboard']}
      />

      {loading ? <LoadingSkeleton rows={6} /> : null}
      {!loading && error ? <div className="panel"><EmptyState title="Unable to load dashboard" description={error} /></div> : null}

      {!loading && !error && isMyDashboard ? (
        <>
          <div className="panel orbit-hello">
            <div>
              <h2>{getGreeting()}, {displayName}!</h2>
              <p>Here's what's happening with your work today.</p>
            </div>
          </div>

          <div className="stats-grid premium-stats-grid">
            {myStats.map((item) => <StatCard key={item.title} {...item} />)}
          </div>

          <div className="dashboard-main-grid orbit-grid-top">
            <article className="panel orbit-attendance-card">
              <div className="panel-head">
                <h3>This Month Attendance</h3>
                <span className="badge badge-info">{displayMonth}</span>
              </div>
              <div className="orbit-calendar">
                {calendarRows.map((row, ridx) => row.map((cell, cidx) => (
                  <span key={`${ridx}-${cidx}-${cell}`} className={`orbit-cell ${ridx === 0 ? 'head' : ''} ${cell === '25' ? 'absent' : ''}`}>{cell}</span>
                )))}
              </div>
              <div className="orbit-legend">
                <span><i className="dot present" /> Present</span>
                <span><i className="dot absent" /> Absent</span>
                <span><i className="dot off" /> Weekly Off</span>
              </div>
            </article>

            <article className="panel orbit-leave-card">
              <div className="panel-head"><h3>Leave Balance</h3></div>
              <div className="orbit-leave">
                <div className="orbit-donut"><strong>{totalLeaveDays.toFixed(1)}</strong><small>Total Days</small></div>
                <ul className="list">
                  <li><span>Casual Leave</span><strong>{leaveBalance?.casual ?? 0} Days</strong></li>
                  <li><span>Sick Leave</span><strong>{leaveBalance?.sick ?? 0} Days</strong></li>
                  <li><span>Earned Leave</span><strong>{leaveBalance?.earned ?? 0} Days</strong></li>
                </ul>
              </div>
            </article>
          </div>

          <div className="dashboard-main-grid orbit-grid-bottom">
            <article className="panel orbit-announcements-card">
              <div className="panel-head">
                <h3>Recent Announcements</h3>
                <Button variant="ghost">View All</Button>
              </div>
              {myAnnouncements.length ? <ul className="list">
                {myAnnouncements.map((item) => (
                  <li key={item.id}><strong>{item.title}</strong><br />{item.message}</li>
                ))}
              </ul> : <EmptyState title="No announcements" description="Updates from HR/Admin appear here." />}
            </article>

            <article className="panel orbit-holidays-card">
              <div className="panel-head"><h3>Upcoming Holidays</h3></div>
              {myHolidays.length ? <ul className="list">
                {myHolidays.slice(0, 3).map((holiday) => (
                  <li key={`${holiday.name}-${holiday.date}`}><strong>{holiday.name}</strong><br />{holiday.date}</li>
                ))}
              </ul> : <EmptyState title="No holidays" description="Upcoming holidays appear here." />}
            </article>
          </div>
        </>
      ) : null}

      {!loading && !error ? (
        !isMyDashboard ? (
        <>
          <div className="stats-grid premium-stats-grid">
            {stats.map((item) => <StatCard key={item.title} {...item} />)}
          </div>

          <div className="dashboard-main-grid">
            <article className="panel company-chart-card company-chart-card--wide">
              <div className="panel-head company-chart-head">
                <div>
                  <h3>Attendance Health</h3>
                  <p>Present vs absent movement across the last 7 days.</p>
                </div>
                <span className="company-chart-badge">{attendanceSummary.rate}% average attendance</span>
              </div>
              <div className="company-chart-canvas company-chart-canvas--wide">
                {attendanceTrendData.length ? <ResponsiveContainer width="100%" height="100%" minWidth={240} minHeight={240}>
                  <AreaChart data={attendanceTrendData}>
                    <defs>
                      <linearGradient id="hrAttendancePresent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.62} />
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0.08} />
                      </linearGradient>
                      <linearGradient id="hrAttendanceAbsent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ef4444" stopOpacity={0.36} />
                        <stop offset="100%" stopColor="#ef4444" stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(77, 98, 161, 0.12)" strokeDasharray="4 4" />
                    <XAxis dataKey="day" tick={{ fill: '#4a5f95', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#4a5f95', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Area type="monotone" dataKey="present" name="Present" stroke="#10b981" fill="url(#hrAttendancePresent)" strokeWidth={3} />
                    <Area type="monotone" dataKey="absent" name="Absent" stroke="#ef4444" fill="url(#hrAttendanceAbsent)" strokeWidth={2.4} />
                  </AreaChart>
                </ResponsiveContainer> : <EmptyState title="No attendance data" description="Attendance trends appear once records are marked." />}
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
            </article>

            <article className="panel">
              <div className="panel-head"><h3>Leave Mix</h3></div>
              <div style={{ height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={leaveMixData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={90} paddingAngle={3}>
                      {leaveMixData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>

          <div className="dashboard-main-grid">
            <article className="panel">
              <div className="panel-head"><h3>Department Strength</h3></div>
              <div style={{ height: 260 }}>
                {departmentStrengthData.length ? <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={departmentStrengthData}>
                    <CartesianGrid stroke="rgba(148,163,184,0.24)" strokeDasharray="4 4" />
                    <XAxis dataKey="department" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 12 }} />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]} fill="#6366f1" />
                  </BarChart>
                </ResponsiveContainer> : <EmptyState title="No department data" description="Department strength appears once employees are assigned." />}
              </div>
            </article>

            <article className="panel">
              <div className="panel-head"><h3>Payroll Trend (Lakh)</h3></div>
              <div style={{ height: 260 }}>
                {payrollTrendData.length ? <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={payrollTrendData}>
                    <defs>
                      <linearGradient id="hrPayrollFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(148,163,184,0.24)" strokeDasharray="4 4" />
                    <XAxis dataKey="month" tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 12 }} />
                    <Area type="monotone" dataKey="payroll" stroke="#8b5cf6" fill="url(#hrPayrollFill)" strokeWidth={3} />
                  </AreaChart>
                </ResponsiveContainer> : <EmptyState title="No payroll data" description="Payroll trends appear once salary records are generated." />}
              </div>
            </article>
          </div>

          <div className="panel">
            <div className="panel-head"><h3>Alerts</h3></div>
            {!data?.alerts?.length ? <EmptyState title="No alerts" description="All critical HR checks look good." /> : (
              <div className="insights-list">
                {data.alerts.map((alert) => (
                  <div key={alert.id} className={`insight-tile ${alert.severity || 'info'}`}>
                    <strong>{alert.title}</strong>
                    <p>{alert.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="panel">
            <div className="panel-head"><h3>Recent Activities</h3></div>
            {!data?.recentActivities?.length ? <EmptyState title="No activity logs" /> : (
              <div className="timeline">
                {data.recentActivities.slice(0, 8).map((item) => (
                  <div key={item.id} className="timeline-item">
                    <span className="timeline-dot" />
                    <div>
                      <strong>{item.action}</strong>
                      <p>{item.message || '-'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
        ) : null
      ) : null}
    </section>
  )
}

export default HrDashboardPage
