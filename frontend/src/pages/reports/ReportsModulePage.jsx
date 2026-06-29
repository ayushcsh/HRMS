import { Download, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { downloadReport, generateReport, listReports } from '../../api/reportsApi'
import Button from '../../components/ui/Button'
import DataTable from '../../components/ui/DataTable'
import FilterDropdown from '../../components/ui/FilterDropdown'
import FormInput from '../../components/ui/FormInput'
import PageHeader from '../../components/ui/PageHeader'

const reportGroups = {
  'Business Reports': ['Tenant Reports', 'Revenue Reports', 'Subscription Reports', 'Billing Reports'],
  'Ops Reports': ['User Reports', 'Support Reports', 'Storage Reports'],
  'Security & Platform': ['Security Reports', 'Login Reports', 'API Usage Reports', 'System Health Reports', 'Audit Reports']
}

const groupByReportType = Object.fromEntries(
  Object.entries(reportGroups).flatMap(([group, types]) => types.map((type) => [type, group]))
)

const allTypes = Object.values(reportGroups).flat()
const formatOptions = [{ value: 'csv', label: 'CSV' }, { value: 'json', label: 'JSON' }]

const toDateText = (value) => {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString()
}

const toDateTimeText = (value) => {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString()
}

const getDownloadFileName = (response, fallback = 'hrms-report.csv') => {
  const disposition = response?.headers?.['content-disposition'] || ''
  const utfMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utfMatch?.[1]) return decodeURIComponent(utfMatch[1].replace(/"/g, ''))

  const nameMatch = disposition.match(/filename="?([^";]+)"?/i)
  return nameMatch?.[1] || fallback
}

const saveBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function ClassifiedReportTypeSelect({ value, onChange }) {
  return (
    <label className="form-input-wrap reports-type-select">
      <span>Report Type</span>
      <select className="form-input" value={value} onChange={(event) => onChange(event.target.value)}>
        {Object.entries(reportGroups).map(([group, types]) => (
          <optgroup key={group} label={group}>
            {types.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}

function ReportsModulePage({ page }) {
  const [rows, setRows] = useState([])
  const [toast, setToast] = useState({ type: '', message: '' })
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [format, setFormat] = useState('csv')
  const [selectedType, setSelectedType] = useState('Tenant Reports')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [downloadingId, setDownloadingId] = useState('')

  const selectedGroup = groupByReportType[selectedType] || 'Business Reports'

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast({ type: '', message: '' }), 2200)
  }

  const loadReports = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const payload = await listReports({ limit: 200 })
      setRows(payload?.items || [])
      if (!silent) showToast('success', 'Reports refreshed')
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Failed to load reports')
      setRows([])
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (page && allTypes.includes(page)) {
      setSelectedType(page)
      return
    }
    if (page && reportGroups[page]?.[0]) {
      setSelectedType(reportGroups[page][0])
      return
    }
    setSelectedType('Tenant Reports')
  }, [page])

  useEffect(() => {
    const today = new Date()
    const prior = new Date()
    prior.setDate(today.getDate() - 30)
    setToDate(today.toISOString().slice(0, 10))
    setFromDate(prior.toISOString().slice(0, 10))
  }, [])

  useEffect(() => {
    loadReports({ silent: true })
  }, [loadReports])

  const handleDownload = async (row, { silent = false } = {}) => {
    if (!row?.id || downloadingId) return
    setDownloadingId(row.id)
    try {
      const response = await downloadReport(row.id)
      const blob = response.data instanceof Blob
        ? response.data
        : new Blob([response.data], { type: response?.headers?.['content-type'] || 'application/octet-stream' })
      saveBlob(blob, getDownloadFileName(response, row.fileName || `hrms-report.${row.format || 'csv'}`))
      if (!silent) showToast('success', 'Report downloaded')
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Failed to download report')
    } finally {
      setDownloadingId('')
    }
  }

  const cols = [
    { key: 'reportType', label: 'Report Type' },
    { key: 'group', label: 'Category' },
    { key: 'fromDate', label: 'From' },
    { key: 'toDate', label: 'To' },
    { key: 'format', label: 'Format' },
    { key: 'status', label: 'Status' },
    { key: 'rowCount', label: 'Rows' },
    { key: 'resultSummary', label: 'Summary' },
    { key: 'dateTime', label: 'Generated At' },
    { key: 'download', label: 'Download', sortable: false }
  ]

  const tableRows = useMemo(() => rows
    .map((x) => ({
      ...x,
      group: x.group || groupByReportType[x.reportType] || '-',
      fromDate: toDateText(x.fromDate),
      toDate: toDateText(x.toDate),
      format: String(x.format || '').toUpperCase(),
      rowCount: Number(x.rowCount || 0),
      dateTime: toDateTimeText(x.dateTime),
      download: (
        <button
          type="button"
          className="report-download-btn"
          onClick={() => handleDownload(x)}
          disabled={downloadingId === x.id || x.status !== 'success'}
        >
          <Download size={15} />
          <span>{downloadingId === x.id ? 'Downloading' : 'Download'}</span>
        </button>
      )
    })), [rows, downloadingId])

  const runGenerate = async (fmt) => {
    if (submitting) return
    if (!fromDate || !toDate) return showToast('error', 'Select date range')
    if (new Date(fromDate) > new Date(toDate)) return showToast('error', 'From Date cannot be after To Date')
    const normalizedFormat = String(fmt || format || '').trim().toLowerCase()
    if (!['csv', 'json'].includes(normalizedFormat)) return showToast('error', 'Format must be csv or json')

    setSubmitting(true)
    try {
      const payload = await generateReport({
        reportType: selectedType,
        fromDate,
        toDate,
        format: normalizedFormat
      })
      const report = payload?.data
      if (report) {
        setRows((prev) => [report, ...prev.filter((item) => item.id !== report.id)])
        await handleDownload(report, { silent: true })
      }
      await loadReports({ silent: true })
      showToast('success', payload?.message || `${normalizedFormat.toUpperCase()} report generated`)
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Failed to generate report')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="section-layout reports-page">
      <PageHeader
        title="Reports"
        description="Generate downloadable reports from live platform data."
        breadcrumb={['Super Admin', 'Reports']}
        primaryActionLabel="Refresh"
        onPrimaryAction={() => loadReports()}
      />
      {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

      <div id="reports-generator-section" className="panel reports-generator-panel">
        <div className="reports-panel-head">
          <h3>Generate Report</h3>
          <span>{selectedGroup}</span>
        </div>
        <div className="form-grid">
          <ClassifiedReportTypeSelect value={selectedType} onChange={setSelectedType} />
          <FormInput label="From Date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <FormInput label="To Date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <FilterDropdown label="Format" value={format} onChange={setFormat} options={formatOptions} />
        </div>
        <div className="actions-row reports-actions-row">
          <Button disabled={submitting} onClick={() => runGenerate(format)}><Download size={14} /> {submitting ? 'Generating...' : 'Generate & Download'}</Button>
          <Button variant="ghost" disabled={submitting} onClick={() => runGenerate('csv')}><Download size={14} /> Export CSV</Button>
          <Button variant="ghost" disabled={submitting} onClick={() => runGenerate('json')}><Download size={14} /> Export JSON</Button>
          <Button variant="ghost" disabled={loading} onClick={() => loadReports()}><RefreshCw size={14} /> Refresh</Button>
        </div>
      </div>

      <div id="reports-history-section" className="panel reports-history-panel">
        <div className="reports-panel-head">
          <h3>Report History</h3>
          <span>{tableRows.length} saved</span>
        </div>
        <DataTable
          columns={cols}
          rows={tableRows}
          loading={loading}
          showActions={false}
          emptyTitle="No report history found"
          emptyDescription="Generate a report to create a downloadable history record."
        />
      </div>
    </section>
  )
}

export default ReportsModulePage
