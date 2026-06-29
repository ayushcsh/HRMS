import { useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import DataTable from '../../components/ui/DataTable'
import SearchBar from '../../components/ui/SearchBar'
import FilterDropdown from '../../components/ui/FilterDropdown'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import FormInput from '../../components/ui/FormInput'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import LoadingSkeleton from '../../components/ui/LoadingSkeleton'
import EmptyState from '../../components/ui/EmptyState'
import StatCard from '../../components/ui/StatCard'
import { fetchCompanies } from '../../api/companyManagementApi'
import { createPayment, deletePayment, listInvoices, updatePayment } from '../../api/subscriptionBillingApi'
import { getRevenueAnalyticsSummary, listRevenueAnalytics } from '../../api/revenueAnalyticsApi'
import { formatDateTime } from '../../utils/dateFormat'
import { CalendarDays, IndianRupee, ReceiptText, TrendingUp } from 'lucide-react'

const revenueColumns = [
  { key: 'period', label: 'Period' },
  { key: 'revenue', label: 'Revenue' },
  { key: 'companies', label: 'Companies' },
  { key: 'bookedRevenue', label: 'Booked Revenue' },
  { key: 'transactions', label: 'Paid Txns' },
  { key: 'status', label: 'Status' },
  { key: 'updatedAt', label: 'Last Updated' }
]

const planRevenueColumns = [
  { key: 'plan', label: 'Plan' },
  { key: 'revenue', label: 'Monthly Revenue' },
  { key: 'companies', label: 'Companies' },
  { key: 'bookedRevenue', label: 'Booked Revenue' },
  { key: 'transactions', label: 'Paid Txns' },
  { key: 'updatedAt', label: 'Last Updated' }
]

const customerRevenueColumns = [
  { key: 'company', label: 'Company' },
  { key: 'plan', label: 'Plan' },
  { key: 'revenue', label: 'Monthly Revenue' },
  { key: 'bookedRevenue', label: 'Booked Revenue' },
  { key: 'transactions', label: 'Paid Txns' },
  { key: 'updatedAt', label: 'Last Updated' }
]

const defaultForm = { company: '', invoice: '', amount: 0, method: 'card', status: 'completed', transactionRef: '', transactionDate: '' }
const monthlyRevenuePage = 'Monthly Revenue'
const annualRevenuePage = 'Annual Revenue'
const revenueByPlanPage = 'Revenue by Plan'
const topPayingCustomersPage = 'Top Paying Customers'
const revenueModuleRoot = '/super-admin/revenue-and-analytics'
const revenueWorkspaceGroups = [
  {
    title: 'Revenue Views',
    path: `${revenueModuleRoot}/monthly-revenue`,
    items: [
      { label: 'Monthly Revenue', path: `${revenueModuleRoot}/monthly-revenue` },
      { label: 'Annual Revenue', path: `${revenueModuleRoot}/annual-revenue` }
    ]
  },
  {
    title: 'Growth Metrics',
    path: `${revenueModuleRoot}/mrr-analytics`,
    items: [
      { label: 'MRR Analytics', path: `${revenueModuleRoot}/mrr-analytics` },
      { label: 'ARR Analytics', path: `${revenueModuleRoot}/arr-analytics` },
      { label: 'Revenue Forecasting', path: `${revenueModuleRoot}/revenue-forecasting` },
      { label: 'Renewal Rate', path: `${revenueModuleRoot}/renewal-rate` },
      { label: 'Churn Analytics', path: `${revenueModuleRoot}/churn-analytics` }
    ]
  },
  {
    title: 'Breakdowns',
    path: `${revenueModuleRoot}/revenue-by-plan`,
    items: [
      { label: 'Revenue by Plan', path: `${revenueModuleRoot}/revenue-by-plan` },
      { label: 'Top Paying Customers', path: `${revenueModuleRoot}/top-paying-customers` }
    ]
  }
]

const viewSlugByPage = {
  [monthlyRevenuePage]: 'monthly-revenue',
  [annualRevenuePage]: 'annual-revenue',
  'MRR Analytics': 'mrr-analytics',
  'ARR Analytics': 'arr-analytics',
  'Revenue Forecasting': 'revenue-forecasting',
  'Renewal Rate': 'renewal-rate',
  'Churn Analytics': 'churn-analytics',
  [revenueByPlanPage]: 'revenue-by-plan',
  [topPayingCustomersPage]: 'top-paying-customers'
}

const getViewSlug = (value) => viewSlugByPage[value || monthlyRevenuePage] || 'monthly-revenue'

const formatCurrency = (value, currency = 'INR') => {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2
    }).format(Number(value || 0))
  } catch (_error) {
    return `${currency} ${Number(value || 0).toFixed(2)}`
  }
}

const formatPeriod = (periodKey, periodType) => {
  const text = String(periodKey || '')
  if (periodType === 'month' || /^\d{4}-\d{2}$/.test(text)) {
    const [year, month] = text.split('-').map(Number)
    return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(new Date(year, month - 1, 1))
  }
  return text || '-'
}

const getMetricValue = (item) => Number(item?.metricValue ?? item?.amount ?? 0)

function RevenueAnalyticsModulePage({ page }) {
  const { pathname } = useLocation()
  const [items, setItems] = useState([])
  const [invoices, setInvoices] = useState([])
  const [companies, setCompanies] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [pagination, setPagination] = useState({ page: 1, limit: 10 })
  const [toast, setToast] = useState({ type: '', message: '' })

  const [open, setOpen] = useState(false)
  const [viewOnly, setViewOnly] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [form, setForm] = useState(defaultForm)
  const [saveBusy, setSaveBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [targetId, setTargetId] = useState('')
  const activeWorkspaceGroupIndex = useMemo(() => {
    const foundIndex = revenueWorkspaceGroups.findIndex((group) =>
      group.items.some((item) => pathname === item.path || pathname.startsWith(`${item.path}/`))
    )
    return foundIndex >= 0 ? foundIndex : 0
  }, [pathname])
  const activeWorkspaceGroup = revenueWorkspaceGroups[activeWorkspaceGroupIndex] || revenueWorkspaceGroups[0]
  const activePage = page || monthlyRevenuePage
  const activeView = useMemo(() => getViewSlug(activePage), [activePage])

  const notifyError = (message) => setToast({ type: 'error', message })
  const notifySuccess = (message) => setToast({ type: 'success', message })

  const load = async () => {
    setLoading(true)
    try {
      const [analyticsRes, summaryRes, invoiceRes, companyRes] = await Promise.all([
        listRevenueAnalytics({ view: activeView, page: 1, limit: 500, search, status }),
        getRevenueAnalyticsSummary(),
        listInvoices({ page: 1, limit: 500, search: '' }),
        fetchCompanies({ page: 1, limit: 500, search: '', status: 'all', plan: 'all' })
      ])
      setItems(analyticsRes.items || [])
      setSummary(summaryRes || null)
      setInvoices(invoiceRes.items || [])
      setCompanies(companyRes.items || [])
    } catch (error) {
      notifyError(error?.response?.data?.message || 'Failed to load revenue data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView, search, status])

  useEffect(() => {
    setPagination((p) => ({ ...p, page: 1 }))
  }, [page, search, status])

  const analyticsRows = useMemo(
    () => items.map((item) => {
      const value = getMetricValue(item)
      const paymentCount = item.metadata?.paymentCount ?? item.metadata?.currentYearPayments ?? '-'
      const companyCount = item.metadata?.companyCount ?? item.metadata?.activeCompanies ?? '-'
      const bookedRevenue = Number(item.metadata?.bookedRevenue ?? 0)
      return {
        id: item._id || item.id,
        company: item.companyName || '-',
        plan: item.planName || item.metadata?.planName || '-',
        period: formatPeriod(item.periodKey, item.periodType),
        periodKey: item.periodKey || '-',
        revenue: formatCurrency(value, item.currency || 'INR'),
        revenueValue: value,
        bookedRevenue: formatCurrency(bookedRevenue, item.currency || 'INR'),
        companies: companyCount,
        transactions: paymentCount,
        status: item.status || 'active',
        updatedAt: item.sourceUpdatedAt ? formatDateTime(item.sourceUpdatedAt) : item.updatedAt ? formatDateTime(item.updatedAt) : '-'
      }
    }),
    [items]
  )

  const viewConfig = useMemo(() => {
    if (activePage === monthlyRevenuePage) {
      return {
        title: 'Monthly Revenue Calculation',
        rows: analyticsRows,
        columns: revenueColumns,
        showActions: false,
        allowCreate: true,
        emptyTitle: 'No monthly revenue calculation found'
      }
    }

    if (activePage === annualRevenuePage) {
      return {
        title: 'Annual Revenue Calculation',
        rows: analyticsRows,
        columns: revenueColumns,
        showActions: false,
        allowCreate: true,
        emptyTitle: 'No annual revenue calculation found'
      }
    }

    if (activePage === revenueByPlanPage) {
      return {
        title: 'Revenue by Plan',
        rows: analyticsRows,
        columns: planRevenueColumns,
        showActions: false,
        allowCreate: false,
        emptyTitle: 'No plan revenue data found'
      }
    }

    if (activePage === topPayingCustomersPage) {
      return {
        title: 'Top Paying Customers',
        rows: analyticsRows,
        columns: customerRevenueColumns,
        showActions: false,
        allowCreate: false,
        emptyTitle: 'No customer revenue data found'
      }
    }

    return {
      title: `${activePage} Records`,
      rows: analyticsRows,
      columns: revenueColumns,
      showActions: false,
      allowCreate: false,
      emptyTitle: `No ${activePage.toLowerCase()} data found`
    }
  }, [activePage, analyticsRows])

  const pagedRows = useMemo(() => {
    const start = (pagination.page - 1) * pagination.limit
    return viewConfig.rows.slice(start, start + pagination.limit)
  }, [viewConfig.rows, pagination.page, pagination.limit])

  const totalPages = Math.max(1, Math.ceil(viewConfig.rows.length / pagination.limit))
  const isCrudView = viewConfig.showActions

  const summaryCards = useMemo(() => {
    const now = new Date()
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const currentYearKey = String(now.getFullYear())
    const monthly = (summary?.monthlyRevenue || []).find((item) => item.periodKey === currentMonthKey) || null
    const annual = (summary?.annualRevenue || []).find((item) => item.periodKey === currentYearKey) || null
    const latestMonthly = (summary?.monthlyRevenue || [])[0] || null
    const latestAnnual = (summary?.annualRevenue || [])[0] || null

    return [
      {
        title: 'This Month',
        value: formatCurrency(getMetricValue(monthly), monthly?.currency || 'INR'),
        trend: formatPeriod(currentMonthKey, 'month'),
        icon: CalendarDays,
        trendTone: 'info'
      },
      {
        title: 'This Year',
        value: formatCurrency(getMetricValue(annual), annual?.currency || 'INR'),
        trend: currentYearKey,
        icon: TrendingUp,
        trendTone: 'success'
      },
      {
        title: 'Latest Month',
        value: formatCurrency(getMetricValue(latestMonthly), latestMonthly?.currency || 'INR'),
        trend: latestMonthly ? `${formatPeriod(latestMonthly.periodKey, 'month')} revenue` : 'No records yet',
        icon: IndianRupee,
        trendTone: 'info'
      },
      {
        title: 'Latest Year',
        value: formatCurrency(getMetricValue(latestAnnual), latestAnnual?.currency || 'INR'),
        trend: latestAnnual ? `${latestAnnual.periodKey} revenue` : 'No records yet',
        icon: ReceiptText,
        trendTone: 'info'
      }
    ]
  }, [summary])

  const openCreate = () => {
    setSelectedId('')
    setForm(defaultForm)
    setFormError('')
    setViewOnly(false)
    setOpen(true)
  }

  const openView = (row) => {
    const found = items.find((item) => item._id === row.id)
    if (!found) return
    setSelectedId(found._id)
    setForm({
      company: found.company?._id || found.company || '',
      invoice: found.invoice?._id || found.invoice || '',
      amount: Number(found.amount || 0),
      method: found.method || 'card',
      status: found.status || 'pending',
      transactionRef: found.transactionRef || '',
      transactionDate: found.transactionDate ? new Date(found.transactionDate).toISOString().slice(0, 10) : ''
    })
    setFormError('')
    setViewOnly(true)
    setOpen(true)
  }

  const openEdit = (row) => {
    const found = items.find((item) => item._id === row.id)
    if (!found) return
    setSelectedId(found._id)
    setForm({
      company: found.company?._id || found.company || '',
      invoice: found.invoice?._id || found.invoice || '',
      amount: Number(found.amount || 0),
      method: found.method || 'card',
      status: found.status || 'pending',
      transactionRef: found.transactionRef || '',
      transactionDate: found.transactionDate ? new Date(found.transactionDate).toISOString().slice(0, 10) : ''
    })
    setFormError('')
    setViewOnly(false)
    setOpen(true)
  }

  const save = async () => {
    if (!form.company || Number(form.amount) <= 0) {
      setFormError('Please select company and enter amount greater than 0.')
      return notifyError('Company and valid amount are required')
    }
    try {
      setSaveBusy(true)
      setFormError('')
      const payload = {
        company: form.company,
        invoice: form.invoice || undefined,
        amount: Number(form.amount),
        method: form.method,
        status: form.status,
        transactionRef: form.transactionRef || undefined,
        transactionDate: form.transactionDate ? new Date(form.transactionDate).toISOString() : undefined
      }
      if (selectedId) {
        await updatePayment(selectedId, payload)
        notifySuccess('Revenue record updated')
      } else {
        await createPayment(payload)
        notifySuccess('Revenue record created')
      }
      setOpen(false)
      await load()
    } catch (error) {
      notifyError(error?.response?.data?.message || 'Failed to save revenue record')
      setFormError(error?.response?.data?.message || 'Failed to save revenue record')
    } finally {
      setSaveBusy(false)
    }
  }

  const remove = async () => {
    if (!targetId) return
    try {
      await deletePayment(targetId)
      notifySuccess('Revenue record deleted')
      setConfirmOpen(false)
      setTargetId('')
      await load()
    } catch (error) {
      notifyError(error?.response?.data?.message || 'Failed to delete revenue record')
    }
  }

  return (
    <section className="section-layout revenue-analytics-page">
      <PageHeader
        title="Revenue & Analytics"
        description="Live revenue records from payment transactions with real database CRUD."
        breadcrumb={['Super Admin', 'Revenue & Analytics', page || 'Monthly Revenue']}
        primaryActionLabel={viewConfig.allowCreate ? 'Add Revenue' : undefined}
        onPrimaryAction={viewConfig.allowCreate ? openCreate : undefined}
      />

      <div className="workspace-nav revenue-workspace-nav" aria-label="Revenue category navigation">
        {revenueWorkspaceGroups.map((group) => (
          <NavLink
            key={group.title}
            to={group.path}
            className={({ isActive }) => `workspace-nav-chip ${isActive || activeWorkspaceGroup.title === group.title ? 'active' : ''}`}
            data-group={group.title.toLowerCase()}
          >
            {group.title.toUpperCase()}
          </NavLink>
        ))}
      </div>

      <div className="workspace-subnav revenue-workspace-subnav" aria-label="Revenue module navigation">
        {activeWorkspaceGroup.items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => `workspace-nav-chip ${isActive ? 'active' : ''}`}
            data-group={activeWorkspaceGroup.title.toLowerCase()}
          >
            {item.label}
          </NavLink>
        ))}
      </div>

      {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

      <div className="stats-grid revenue-summary-grid">
        {summaryCards.map((card) => (
          <StatCard
            key={card.title}
            title={card.title}
            value={card.value}
            trend={card.trend}
            icon={card.icon}
            trendTone={card.trendTone}
          />
        ))}
      </div>

      <div className="panel filters-panel">
        <div className="filters-row">
          <div className="search-wrap">
            <label>Search</label>
            <SearchBar value={search} onChange={setSearch} placeholder="Search period, company, plan..." />
          </div>
          <FilterDropdown
            label="Status Filter"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All' },
              { value: 'pending', label: 'Pending' },
              { value: 'paid', label: 'Paid' },
              { value: 'completed', label: 'Completed' },
              { value: 'failed', label: 'Failed' },
              { value: 'success', label: 'Success' },
              { value: 'refunded', label: 'Refunded' }
            ]}
          />
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>{viewConfig.title}</h3>
          {viewConfig.allowCreate ? <Button onClick={openCreate}>Add</Button> : null}
        </div>
        {loading ? (
          <LoadingSkeleton rows={8} />
        ) : viewConfig.rows.length ? (
          <>
            <DataTable
              columns={viewConfig.columns}
              rows={pagedRows}
              showActions={isCrudView}
              showViewAction={isCrudView}
              showEditAction={isCrudView}
              showDeleteAction={isCrudView}
              onView={openView}
              onEdit={openEdit}
              onDelete={(row) => {
                setTargetId(row.id)
                setConfirmOpen(true)
              }}
            />
            <div className="pagination-row">
              <Button variant="ghost" disabled={pagination.page <= 1} onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}>Prev</Button>
              <span>Page {pagination.page} of {totalPages}</span>
              <Button variant="ghost" disabled={pagination.page >= totalPages} onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}>Next</Button>
            </div>
          </>
        ) : (
          <EmptyState title={viewConfig.emptyTitle} description="Try adjusting filters or add a new transaction in revenue views." />
        )}
      </div>

      <Modal open={open} title={viewOnly ? 'View Revenue Record' : selectedId ? 'Edit Revenue Record' : 'Add Revenue Record'} onClose={() => setOpen(false)}>
        <div className="form-grid">
          <FilterDropdown
            label="Company"
            value={form.company}
            onChange={(value) => setForm((p) => ({ ...p, company: value }))}
            disabled={viewOnly}
            options={[{ value: '', label: 'Select company' }, ...companies.map((company) => ({ value: company._id || company.id, label: company.companyName }))]}
          />
          <FilterDropdown
            label="Invoice"
            value={form.invoice}
            onChange={(value) => setForm((p) => ({ ...p, invoice: value }))}
            disabled={viewOnly}
            options={[{ value: '', label: 'Optional invoice' }, ...invoices.map((invoice) => ({ value: invoice._id, label: `${invoice.invoiceNumber} (${invoice.status})` }))]}
          />
          <FormInput label="Amount" type="number" value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: Number(e.target.value) }))} disabled={viewOnly} />
          <FormInput label="Transaction Ref" value={form.transactionRef} onChange={(e) => setForm((p) => ({ ...p, transactionRef: e.target.value }))} disabled={viewOnly} />
          <FormInput label="Transaction Date" type="date" value={form.transactionDate} onChange={(e) => setForm((p) => ({ ...p, transactionDate: e.target.value }))} disabled={viewOnly} />
          <FilterDropdown
            label="Method"
            value={form.method}
            onChange={(value) => setForm((p) => ({ ...p, method: value }))}
            disabled={viewOnly}
            options={[{ value: 'card', label: 'Card' }, { value: 'bank', label: 'Bank' }, { value: 'upi', label: 'UPI' }, { value: 'wallet', label: 'Wallet' }]}
          />
          <FilterDropdown
            label="Status"
            value={form.status}
            onChange={(value) => setForm((p) => ({ ...p, status: value }))}
            disabled={viewOnly}
            options={[
              { value: 'completed', label: 'Completed' },
              { value: 'paid', label: 'Paid' },
              { value: 'success', label: 'Success' },
              { value: 'pending', label: 'Pending' },
              { value: 'failed', label: 'Failed' },
              { value: 'refunded', label: 'Refunded' }
            ]}
          />
        </div>
        {formError ? <div className="field-error" style={{ marginTop: 8 }}>{formError}</div> : null}
        {viewOnly ? null : (
          <div className="actions-row">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saveBusy}>{saveBusy ? 'Saving...' : 'Save'}</Button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Revenue Record"
        message="Are you sure you want to delete this revenue record?"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={remove}
      />
    </section>
  )
}

export default RevenueAnalyticsModulePage
