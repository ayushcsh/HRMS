import { useEffect, useMemo, useState } from 'react'
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Database,
  Download,
  FolderArchive,
  HardDriveDownload,
  Save,
  TimerReset
} from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import DataTable from '../../components/ui/DataTable'
import Button from '../../components/ui/Button'
import FormInput from '../../components/ui/FormInput'
import FilterDropdown from '../../components/ui/FilterDropdown'
import {
  downloadBackup,
  getBackupOverview,
  listBackupLogs,
  runBackup,
  saveBackupSettings
} from '../../api/backupRestoreApi'

const initialSettings = {
  scheduleEnabled: true,
  scheduleFrequency: 'daily',
  scheduleTime: '02:00',
  retentionDays: 30,
  backupDirectory: 'storage/backups'
}

const scheduleOptions = [
  { value: 'hourly', label: 'Hourly' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' }
]

const formatDateTime = (value) => {
  if (!value) return '-'
  return new Date(value).toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const formatBytes = (bytes = 0) => {
  const value = Number(bytes) || 0
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

const getFileName = (fileUrl = '') => {
  const text = String(fileUrl || '')
  if (!text) return '-'
  return text.split('/').filter(Boolean).at(-1) || text
}

const shortChecksum = (value = '') => {
  const text = String(value || '')
  if (!text) return '-'
  return `${text.slice(0, 10)}...${text.slice(-6)}`
}

const getScheduleLabel = (settings = initialSettings) => {
  if (!settings.scheduleEnabled) return 'Off'
  const frequency = String(settings.scheduleFrequency || 'daily')
  return `${frequency.charAt(0).toUpperCase()}${frequency.slice(1)} at ${settings.scheduleTime || '02:00'}`
}

function BackupRestoreModulePage() {
  const [logs, setLogs] = useState([])
  const [toast, setToast] = useState({ type: '', message: '' })
  const [target, setTarget] = useState('platform-data.zip')
  const [details, setDetails] = useState('')
  const [lastAction, setLastAction] = useState(null)
  const [settings, setSettings] = useState(initialSettings)
  const [overview, setOverview] = useState({ latestBackup: null, backupCount: 0 })
  const [loading, setLoading] = useState(false)
  const [executing, setExecuting] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [downloadingId, setDownloadingId] = useState('')

  const latestBackup = overview.latestBackup

  const statusCards = useMemo(() => [
    {
      label: 'ZIP Backups',
      value: overview.backupCount,
      meta: latestBackup ? `Latest ${formatDateTime(latestBackup.dateTime)}` : 'No backup yet',
      Icon: Archive,
      tone: 'blue'
    },
    {
      label: 'Schedule',
      value: settings.scheduleEnabled ? 'Active' : 'Paused',
      meta: getScheduleLabel(settings),
      Icon: CalendarClock,
      tone: settings.scheduleEnabled ? 'green' : 'amber'
    },
    {
      label: 'Retention',
      value: `${settings.retentionDays || 30} days`,
      meta: 'Local backup policy',
      Icon: TimerReset,
      tone: 'violet'
    },
    {
      label: 'Storage',
      value: 'Local ZIP',
      meta: settings.backupDirectory || initialSettings.backupDirectory,
      Icon: FolderArchive,
      tone: 'slate'
    }
  ], [latestBackup, overview.backupCount, settings])

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast({ type: '', message: '' }), 2200)
  }

  const loadWorkspace = async () => {
    setLoading(true)
    try {
      const [overviewResponse, logsResponse] = await Promise.all([
        getBackupOverview(),
        listBackupLogs({ page: 1, limit: 200 })
      ])
      const data = overviewResponse?.data || {}
      setOverview({
        latestBackup: data.latestBackup || null,
        backupCount: data.backupCount || 0
      })
      setSettings(data.settings || initialSettings)
      setLogs(logsResponse?.items || [])
    } catch (error) {
      showToast('error', error?.response?.data?.message || 'Failed to load Backup')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadWorkspace()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const getDownloadFileName = (response, fallback = 'hrms-backup.zip') => {
    const disposition = response?.headers?.['content-disposition'] || ''
    const utfMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i)
    if (utfMatch?.[1]) return decodeURIComponent(utfMatch[1].replace(/"/g, ''))

    const nameMatch = disposition.match(/filename="?([^";]+)"?/i)
    return nameMatch?.[1] || fallback
  }

  const handleDownload = async (row) => {
    if (!row?.id) return
    setDownloadingId(row.id)
    try {
      const response = await downloadBackup(row.id)
      const fileName = getDownloadFileName(response, row.rawFileName || 'hrms-backup.zip')
      const blob = new Blob([response.data], { type: response.headers?.['content-type'] || 'application/zip' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      showToast('success', 'Backup download started')
    } catch (error) {
      showToast('error', error?.response?.data?.message || 'Failed to download backup')
    } finally {
      setDownloadingId('')
    }
  }

  const visibleRows = useMemo(() => logs.map((item) => ({
    ...item,
    dateTime: formatDateTime(item.dateTime),
    rawFileName: getFileName(item.fileUrl),
    fileUrl: getFileName(item.fileUrl),
    fileSize: formatBytes(item.fileSize),
    checksum: shortChecksum(item.checksum),
    actor: item.actor || 'System',
    download: (
      <button
        type="button"
        className="backup-download-btn"
        onClick={() => handleDownload(item)}
        disabled={downloadingId === item.id || item.status !== 'success'}
      >
        <Download size={15} />
        <span>{downloadingId === item.id ? 'Downloading' : 'Download'}</span>
      </button>
    )
  })), [logs, downloadingId])

  const cols = [
    { key: 'type', label: 'Type' },
    { key: 'target', label: 'Target' },
    { key: 'status', label: 'Status' },
    { key: 'fileUrl', label: 'ZIP File' },
    { key: 'fileSize', label: 'Size' },
    { key: 'checksum', label: 'Checksum' },
    { key: 'actor', label: 'Actor' },
    { key: 'dateTime', label: 'Date/Time' },
    { key: 'download', label: 'Download', sortable: false }
  ]

  const executeBackup = async () => {
    if (!target.trim()) {
      showToast('error', 'Zip file name or target is required')
      return
    }

    setExecuting(true)
    try {
      const response = await runBackup({ type: 'Zip Backup', target, details })
      if (response?.data) {
        setLogs((prev) => [response.data, ...prev])
        setLastAction({
          type: response.data.type,
          target: response.data.target,
          fileUrl: response.data.fileUrl,
          size: response.data.fileSize,
          at: response.data.dateTime
        })
      }
      setDetails('')
      showToast('success', response?.message || 'Zip backup created')
      await loadWorkspace()
      setTimeout(() => {
        document.getElementById('backup-logs-section')?.scrollIntoView({ behavior: 'auto', block: 'start' })
      }, 120)
    } catch (error) {
      showToast('error', error?.response?.data?.message || 'Failed to create zip backup')
    } finally {
      setExecuting(false)
    }
  }

  const saveSettings = async () => {
    setSavingSettings(true)
    try {
      const response = await saveBackupSettings({ value: settings })
      setSettings(response?.data?.value || settings)
      showToast('success', response?.message || 'Backup settings saved')
    } catch (error) {
      showToast('error', error?.response?.data?.message || 'Failed to save backup settings')
    } finally {
      setSavingSettings(false)
    }
  }

  return (
    <section className="section-layout backup-page">
      <PageHeader
        title="Backup Operations"
        primaryActionLabel={loading ? 'Refreshing...' : 'Refresh'}
        onPrimaryAction={loadWorkspace}
      />
      {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

      <div className="backup-status-grid">
        {statusCards.map(({ label, value, meta, Icon, tone }) => (
          <article className={`backup-status-card tone-${tone}`} key={label}>
            <div className="backup-status-icon"><Icon size={19} /></div>
            <div>
              <span>{label}</span>
              <strong>{value}</strong>
              <p>{meta}</p>
            </div>
          </article>
        ))}
      </div>

      <div className="backup-work-grid">
        <section className="backup-card backup-run-card">
          <div className="backup-card-head">
            <div>
              <span className="backup-kicker">Manual ZIP</span>
              <h3>Create Backup</h3>
            </div>
            <div className="backup-source-pill">
              <Database size={16} />
              <span>MongoDB</span>
            </div>
          </div>

          <div className="backup-form-grid">
            <FormInput label="ZIP Target" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="platform-data.zip" />
            <FormInput label="Notes" value={details} onChange={(event) => setDetails(event.target.value)} placeholder="optional" />
          </div>

          <div className="backup-run-footer">
            <div className="backup-output-path">
              <span>Output</span>
              <strong>{settings.backupDirectory || initialSettings.backupDirectory}</strong>
            </div>
            <Button className="backup-execute-btn" onClick={executeBackup} disabled={executing}>
              <HardDriveDownload size={17} />
              {executing ? 'Creating ZIP...' : 'Create ZIP Backup'}
            </Button>
          </div>

          {lastAction ? (
            <div className="backup-result-strip">
              <CheckCircle2 size={18} />
              <div>
                <strong>{getFileName(lastAction.fileUrl)}</strong>
                <span>{formatBytes(lastAction.size)} | {formatDateTime(lastAction.at)}</span>
              </div>
            </div>
          ) : null}
        </section>

        <section className="backup-card backup-policy-card">
          <div className="backup-card-head">
            <div>
              <span className="backup-kicker">Policy</span>
              <h3>Backup Settings</h3>
            </div>
            <label className="backup-toggle">
              <input type="checkbox" checked={Boolean(settings.scheduleEnabled)} onChange={(event) => setSettings((prev) => ({ ...prev, scheduleEnabled: event.target.checked }))} />
              <span className="backup-switch" />
              <span>{settings.scheduleEnabled ? 'On' : 'Off'}</span>
            </label>
          </div>

          <div className="backup-settings-grid">
            <FilterDropdown label="Frequency" value={settings.scheduleFrequency} onChange={(value) => setSettings((prev) => ({ ...prev, scheduleFrequency: value }))} options={scheduleOptions} />
            <FormInput label="Time" value={settings.scheduleTime || ''} onChange={(event) => setSettings((prev) => ({ ...prev, scheduleTime: event.target.value }))} />
            <FormInput label="Directory" value={settings.backupDirectory || ''} onChange={(event) => setSettings((prev) => ({ ...prev, backupDirectory: event.target.value }))} />
            <FormInput label="Retention Days" type="number" min="1" value={String(settings.retentionDays ?? '')} onChange={(event) => setSettings((prev) => ({ ...prev, retentionDays: Number(event.target.value) }))} />
          </div>

          <div className="backup-policy-footer">
            <div>
              <span>Next Schedule</span>
              <strong>{getScheduleLabel(settings)}</strong>
            </div>
            <Button variant="ghost" onClick={saveSettings} disabled={savingSettings}>
              <Save size={16} />
              {savingSettings ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </section>
      </div>

      <section className="backup-card backup-log-card" id="backup-logs-section">
        <div className="backup-card-head">
          <div>
            <span className="backup-kicker">History</span>
            <h3>Backup Logs</h3>
          </div>
          <div className="backup-log-summary">
            <span>{visibleRows.length} records</span>
          </div>
        </div>
        <DataTable columns={cols} rows={visibleRows} loading={loading} showActions={false} hideEmptyState={false} emptyTitle="No backup logs found" />
      </section>
    </section>
  )
}

export default BackupRestoreModulePage
