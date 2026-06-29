import { useEffect, useMemo, useState } from 'react'
import Button from '../../../components/ui/Button'
import EmptyState from '../../../components/ui/EmptyState'
import FilterDropdown from '../../../components/ui/FilterDropdown'
import PageHeader from '../../../components/ui/PageHeader'
import { useAuth } from '../../../hooks/useAuth'
import { createFeedback, listFeedback, updateFeedback } from '../../../api/feedbackApi'
import FeedbackDetailsModal from './FeedbackDetailsModal'
import FeedbackFormModal from './FeedbackFormModal'
import FeedbackStatsCards from './FeedbackStatsCards'
import FeedbackTable from './FeedbackTable'

const statusOptions = [
  { value: 'all', label: 'All Status' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Reviewed', label: 'Reviewed' },
  { value: 'Implemented', label: 'Implemented' }
]

const today = () => new Date().toISOString().slice(0, 10)

const resolveEmployeeContext = (user) => ({
  employeeId: String(user?.employeeId || user?.id || user?.userId || user?._id || 'EMP-001'),
  employeeName: String(user?.name || user?.fullName || 'Employee'),
  department: String(user?.department || user?.departmentName || user?.profile?.department || 'General')
})

const createForm = (ctx, feedbackNo = '') => ({
  id: '',
  feedbackNo,
  employeeId: ctx.employeeId,
  employeeName: ctx.employeeName,
  department: ctx.department,
  dateSubmitted: today(),
  feedbackCategory: 'Work Culture',
  feedbackType: 'Suggestion',
  feedbackDetails: '',
  actionTaken: '',
  status: 'Pending'
})

function EmployeeFeedbackPage() {
  const auth = useAuth()
  const user = auth?.user || null
  const employeeCtx = useMemo(() => resolveEmployeeContext(user), [user])

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [rows, setRows] = useState([])

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [formOpen, setFormOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [editingId, setEditingId] = useState('')
  const [form, setForm] = useState(createForm(employeeCtx, ''))
  const [toast, setToast] = useState({ type: '', message: '' })

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast({ type: '', message: '' }), 2200)
  }

  const loadRows = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await listFeedback('employee', { limit: 500 })
      setRows(res?.items || res?.data || [])
    } catch (err) {
      setRows([])
      setError(err?.response?.data?.message || err?.message || 'Failed to load feedback records')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    try {
      loadRows()
    } catch (err) {
      setLoading(false)
      setRows([])
      setError(err?.message || 'Unable to render feedback module')
    }
  }, [employeeCtx.employeeId])

  const openNew = () => {
    setEditingId('')
    setForm(createForm(employeeCtx, ''))
    setFormOpen(true)
  }

  const openEdit = (row) => {
    if (row.status !== 'Pending') {
      showToast('error', 'Only pending feedback can be edited')
      return
    }
    setEditingId(row.id)
    setForm({ ...row })
    setFormOpen(true)
  }

  const validate = () => {
    if (!form.feedbackCategory || !form.feedbackType || !form.feedbackDetails.trim()) {
      setError('Category, Type and Feedback Details are required')
      return false
    }
    return true
  }

  const onSubmit = async () => {
    if (!validate()) return
    setSubmitting(true)
    setError('')
    try {
      if (editingId) {
        await updateFeedback('employee', editingId, {
          feedbackCategory: form.feedbackCategory,
          feedbackType: form.feedbackType,
          feedbackDetails: form.feedbackDetails.trim()
        })
        showToast('success', 'Feedback updated')
      } else {
        await createFeedback('employee', { ...form, feedbackDetails: form.feedbackDetails.trim() })
        showToast('success', 'Feedback submitted')
      }
      setFormOpen(false)
      await loadRows()
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to save feedback')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (!q) return true
      const bag = [item.feedbackNo, item.feedbackCategory, item.feedbackType, item.status, item.feedbackDetails].join(' ').toLowerCase()
      return bag.includes(q)
    })
  }, [rows, search, statusFilter])

  return (
    <section className="section-layout">
      <PageHeader
        title="Feedback Module"
        description="Submit and track your feedback across categories."
        breadcrumb={['Employee Portal', 'Feedback']}
        primaryActionLabel="Submit Feedback"
        onPrimaryAction={openNew}
      />

      {toast.message ? <div className={`grievance-toast grievance-toast-${toast.type || 'success'}`}>{toast.message}</div> : null}
      {error ? <div className="panel error-banner">{error}</div> : null}

      <FeedbackStatsCards rows={rows} loading={loading} />

      <div className="panel">
        <div className="filters-row grievance-filters-grid">
          <label className="form-input-wrap grievance-search-wrap">
            <span>Search</span>
            <input className="form-input" placeholder="Search by no, category, type, status, details" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <FilterDropdown label="Status" value={statusFilter} onChange={setStatusFilter} options={statusOptions} />
          <div className="actions-row" style={{ alignSelf: 'end' }}>
            <Button variant="ghost" onClick={loadRows}>Refresh</Button>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>My Feedback</h3></div>
        {!loading && filteredRows.length === 0 ? <EmptyState title="No feedback found" description="Use Submit Feedback to create your first entry." /> : (
          <FeedbackTable
            loading={loading}
            rows={filteredRows}
            onView={(row) => { setSelected(row); setDetailsOpen(true) }}
            onEdit={openEdit}
            canWithdraw={false}
            canDelete={false}
          />
        )}
      </div>

      <FeedbackFormModal open={formOpen} onClose={() => setFormOpen(false)} form={form} setForm={setForm} submitting={submitting} editing={Boolean(editingId)} onSubmit={onSubmit} />
      <FeedbackDetailsModal open={detailsOpen} onClose={() => setDetailsOpen(false)} feedback={selected} loading={false} />

    </section>
  )
}

export default EmployeeFeedbackPage
