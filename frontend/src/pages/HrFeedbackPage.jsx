import { useEffect, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import Button from '../components/ui/Button'
import EmptyState from '../components/ui/EmptyState'
import FilterDropdown from '../components/ui/FilterDropdown'
import Modal from '../components/ui/Modal'
import SearchBar from '../components/ui/SearchBar'
import { createFeedback, listFeedback, updateFeedback, updateFeedbackStatus } from '../api/feedbackApi'

const statusOptions = [
  { value: 'all', label: 'All Status' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Reviewed', label: 'Reviewed' },
  { value: 'Implemented', label: 'Implemented' },
  { value: 'Closed', label: 'Closed' }
]

const categoryOptions = [
  { value: 'Work Culture', label: 'Work Culture' },
  { value: 'Management', label: 'Management' },
  { value: 'Training', label: 'Training' },
  { value: 'Facilities', label: 'Facilities' },
  { value: 'Policy', label: 'Policy' },
  { value: 'Other', label: 'Other' }
]

const typeOptions = [
  { value: 'Suggestion', label: 'Suggestion' },
  { value: 'Concern', label: 'Concern' },
  { value: 'Appreciation', label: 'Appreciation' },
  { value: 'Improvement', label: 'Improvement' }
]

const initialForm = {
  employeeId: '',
  feedbackCategory: 'Work Culture',
  feedbackType: 'Suggestion',
  feedbackDetails: '',
  actionTaken: '',
  status: 'Pending'
}

function HrFeedbackPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [employee, setEmployee] = useState('all')
  const [category, setCategory] = useState('all')
  const [toast, setToast] = useState(null)

  const [open, setOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState(initialForm)

  const loadRows = async () => {
    setLoading(true)
    try {
      const res = await listFeedback('hr', { limit: 500 })
      setRows(res?.items || res?.data || [])
    } catch (error) {
      setRows([])
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to load feedback' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadRows() }, [])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const employeeOptions = useMemo(() => {
    const people = new Map()
    rows.forEach((row) => {
      const id = String(row.employeeId || row.submitterId || '').trim()
      if (!id) return
      people.set(id, `${row.employeeName || row.submitterName || 'User'} (${id})`)
    })
    return [...people.entries()].map(([value, label]) => ({ value, label }))
  }, [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((row) => {
      if (status !== 'all' && row.status !== status) return false
      if (employee !== 'all' && String(row.employeeId || row.submitterId) !== employee) return false
      if (category !== 'all' && row.feedbackCategory !== category) return false
      if (!q) return true
      return `${row.feedbackNo} ${row.employeeName} ${row.submitterName} ${row.feedbackCategory} ${row.feedbackType} ${row.feedbackDetails}`.toLowerCase().includes(q)
    })
  }, [rows, search, status, employee, category])

  const stats = useMemo(() => ({
    total: rows.length,
    pending: rows.filter((x) => x.status === 'Pending').length,
    reviewed: rows.filter((x) => x.status === 'Reviewed').length,
    implemented: rows.filter((x) => x.status === 'Implemented').length
  }), [rows])

  const openCreate = () => {
    setEditingId('')
    setForm(initialForm)
    setOpen(true)
  }

  const openEdit = (row) => {
    setEditingId(row.id)
    setForm({
      employeeId: row.employeeId || '',
      feedbackCategory: row.feedbackCategory || 'Work Culture',
      feedbackType: row.feedbackType || 'Suggestion',
      feedbackDetails: row.feedbackDetails || '',
      actionTaken: row.actionTaken || '',
      status: row.status || 'Pending'
    })
    setOpen(true)
  }

  const save = async () => {
    if (!form.feedbackDetails.trim()) {
      setToast({ type: 'error', message: 'Feedback details required' })
      return
    }

    try {
      if (editingId) {
        await updateFeedback('hr', editingId, { ...form, feedbackDetails: form.feedbackDetails.trim() })
        setToast({ type: 'success', message: 'Feedback updated' })
      } else {
        await createFeedback('hr', { ...form, feedbackDetails: form.feedbackDetails.trim() })
        setToast({ type: 'success', message: 'Feedback submitted' })
      }
      setOpen(false)
      await loadRows()
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to save feedback' })
    }
  }

  const changeStatus = async (row, nextStatus) => {
    const actionTaken = nextStatus === 'Reviewed'
      ? 'Reviewed by HR'
      : nextStatus === 'Implemented'
        ? 'Action implemented by HR'
        : nextStatus === 'Closed'
          ? 'Feedback closed by HR'
          : row.actionTaken
    try {
      await updateFeedbackStatus('hr', row.id, { status: nextStatus, actionTaken })
      setToast({ type: 'success', message: `Marked as ${nextStatus}` })
      await loadRows()
    } catch (error) {
      setToast({ type: 'error', message: error?.response?.data?.message || 'Failed to update feedback status' })
    }
  }

  return (
    <section className="section-layout">
      <PageHeader
        title="Feedback Module"
        description="HR review workspace for employee feedback with action tracking."
        breadcrumb={['HR Portal', 'Feedback']}
        primaryActionLabel="Submit Feedback"
        onPrimaryAction={openCreate}
      />

      {toast ? <div className={`toast ${toast.type === 'success' ? 'toast-success' : 'toast-error'}`}>{toast.message}</div> : null}

      <div className="stats-grid">
        <div className="stat-card"><p>Total Feedback</p><h3>{stats.total}</h3></div>
        <div className="stat-card"><p>Pending</p><h3>{stats.pending}</h3></div>
        <div className="stat-card"><p>Reviewed</p><h3>{stats.reviewed}</h3></div>
        <div className="stat-card"><p>Implemented</p><h3>{stats.implemented}</h3></div>
      </div>

      <div className="panel filters-panel">
        <div className="filters-row admin-filters-grid">
          <div className="search-wrap">
            <label>Search</label>
            <SearchBar value={search} onChange={setSearch} placeholder="Search by no, person, category, details" />
          </div>
          <FilterDropdown label="Person" value={employee} onChange={setEmployee} options={[{ value: 'all', label: 'All People' }, ...employeeOptions]} />
          <FilterDropdown label="Category" value={category} onChange={setCategory} options={[{ value: 'all', label: 'All Categories' }, ...categoryOptions]} />
          <FilterDropdown label="Status" value={status} onChange={setStatus} options={statusOptions} />
        </div>
        <div className="actions-row" style={{ marginTop: 10 }}>
          <Button variant="ghost" onClick={loadRows}><RefreshCw size={14} /> Refresh</Button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>HR Feedback Records</h3></div>
        {loading ? <EmptyState title="Loading..." description="Please wait." /> : filtered.length === 0 ? (
          <EmptyState title="No feedback found" description="Feedback from HR, managers, and employees will appear here." />
        ) : (
          <div className="table-wrap hr-records-table">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Person</th>
                  <th>Role</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id}>
                    <td>{row.feedbackNo}</td>
                    <td>{row.employeeName || row.submitterName}</td>
                    <td>{row.submitterRole || '-'}</td>
                    <td>{row.feedbackCategory}</td>
                    <td><span className={`badge badge-${String(row.status || '').toLowerCase()}`}>{row.status}</span></td>
                    <td>{row.dateSubmitted}</td>
                    <td>
                      <div className="table-actions">
                        <button className="text-btn action-view" onClick={() => { setSelected(row); setDetailsOpen(true) }}>View</button>
                        <button className="text-btn action-edit" onClick={() => openEdit(row)}>Edit</button>
                        {row.status === 'Pending' ? <button className="text-btn action-review" onClick={() => changeStatus(row, 'Reviewed')}>Mark Reviewed</button> : null}
                        {row.status === 'Reviewed' ? <button className="text-btn action-toggle" onClick={() => changeStatus(row, 'Implemented')}>Mark Implemented</button> : null}
                        {row.status !== 'Closed' ? <button className="text-btn action-close" onClick={() => changeStatus(row, 'Closed')}>Close</button> : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={open} title={editingId ? 'Edit Feedback' : 'Add Feedback'} onClose={() => setOpen(false)}>
        <div className="modal-form">
          <FilterDropdown label="Person" value={form.employeeId} onChange={(value) => setForm((p) => ({ ...p, employeeId: value }))} options={[{ value: '', label: 'Current HR user' }, ...employeeOptions]} />
          <FilterDropdown label="Category" value={form.feedbackCategory} onChange={(value) => setForm((p) => ({ ...p, feedbackCategory: value }))} options={categoryOptions} />
          <FilterDropdown label="Type" value={form.feedbackType} onChange={(value) => setForm((p) => ({ ...p, feedbackType: value }))} options={typeOptions} />
          <label className="form-input-wrap">
            <span>Feedback Details</span>
            <textarea className="form-input" rows={4} value={form.feedbackDetails} onChange={(e) => setForm((p) => ({ ...p, feedbackDetails: e.target.value }))} />
          </label>
          <div className="actions-row">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save}>{editingId ? 'Save Changes' : 'Submit Feedback'}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={detailsOpen} title="Feedback Details" onClose={() => setDetailsOpen(false)}>
        {!selected ? null : (
          <div className="modal-form">
            <div className="inline-action-card"><strong>Feedback No:</strong> <span>{selected.feedbackNo}</span></div>
            <div className="inline-action-card"><strong>Person:</strong> <span>{selected.employeeName || selected.submitterName} ({selected.employeeId || selected.submitterId})</span></div>
            <div className="inline-action-card"><strong>Role:</strong> <span>{selected.submitterRole || '-'}</span></div>
            <div className="inline-action-card"><strong>Department:</strong> <span>{selected.department || '-'}</span></div>
            <div className="inline-action-card"><strong>Category:</strong> <span>{selected.feedbackCategory}</span></div>
            <div className="inline-action-card"><strong>Type:</strong> <span>{selected.feedbackType}</span></div>
            <div className="inline-action-card"><strong>Status:</strong> <span>{selected.status}</span></div>
            <div className="inline-action-card"><strong>Details:</strong> <span>{selected.feedbackDetails}</span></div>
            <div className="inline-action-card"><strong>Action Taken:</strong> <span>{selected.actionTaken || '-'}</span></div>
          </div>
        )}
      </Modal>
    </section>
  )
}

export default HrFeedbackPage
