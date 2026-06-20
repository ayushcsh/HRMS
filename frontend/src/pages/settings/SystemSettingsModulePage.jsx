import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import FilterDropdown from '../../components/ui/FilterDropdown'
import FormInput from '../../components/ui/FormInput'
import { setDateFormat } from '../../utils/dateFormat'

const SYSTEM_SETTINGS_STORAGE_KEY = 'hrms_frontend_system_settings_v1'

const settingSections = [
  {
    key: 'general_settings',
    title: 'General Settings',
    description: 'Application identity, support contact, and primary business details.'
  },
  {
    key: 'email_settings',
    title: 'Email Settings',
    description: 'SMTP configuration used for notifications and outbound mail.'
  },
  {
    key: 'sms_settings',
    title: 'SMS Settings',
    description: 'Fallback SMS delivery settings for alerts and verification.'
  },
  {
    key: 'whatsapp_settings',
    title: 'WhatsApp Settings',
    description: 'WhatsApp API connection details for rich message delivery.'
  },
  {
    key: 'notification_templates',
    title: 'Notification Templates',
    description: 'Default copy for platform notifications and welcome messages.'
  },
  {
    key: 'timezone_settings',
    title: 'Timezone Settings',
    description: 'Default timezone used for timestamps across the platform.'
  },
  {
    key: 'currency_settings',
    title: 'Currency Settings',
    description: 'Default currency displayed in billing and reports.'
  },
  {
    key: 'language_settings',
    title: 'Language Settings',
    description: 'Primary language selected for the platform experience.'
  },
  {
    key: 'theme_management',
    title: 'Theme Management',
    description: 'Color mode preference for the admin workspace.'
  },
  {
    key: 'branding_settings',
    title: 'Branding Settings',
    description: 'Primary brand color and visual identity controls.'
  },
  {
    key: 'date_format',
    title: 'Date Format',
    description: 'Preferred date format used throughout the UI.'
  },
  {
    key: 'file_upload_limits',
    title: 'File Upload Limits',
    description: 'Maximum upload size allowed for user files.'
  },
  {
    key: 'maintenance_mode',
    title: 'Maintenance Mode',
    description: 'Temporarily limit access while platform maintenance is in progress.'
  },
  {
    key: 'application_version',
    title: 'Application Version',
    description: 'Visible version tag for the current frontend build.'
  }
]

const initialValues = {
  general_settings: { appName: 'HRMS Pro', supportEmail: 'support@hrmspro.com' },
  email_settings: { smtpHost: 'smtp.gmail.com', smtpPort: 587 },
  sms_settings: { provider: 'Twilio', senderId: 'HRMS' },
  whatsapp_settings: { provider: 'Meta Cloud API', phoneNumberId: 'WHATSAPP-001' },
  notification_templates: { welcome: 'Welcome to HRMS. Your account is now active.' },
  timezone_settings: { timezone: 'Asia/Kolkata' },
  currency_settings: { currency: 'INR' },
  language_settings: { defaultLanguage: 'en' },
  theme_management: { theme: 'light' },
  branding_settings: { primaryColor: '#4f67f7' },
  date_format: { format: 'DD-MM-YYYY' },
  file_upload_limits: { maxMb: 25 },
  maintenance_mode: { enabled: false },
  application_version: { version: 'v2.1.0' }
}

const getInitialValues = () => {
  try {
    const raw = localStorage.getItem(SYSTEM_SETTINGS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed?.values ? parsed.values : initialValues
  } catch {
    return initialValues
  }
}

function SystemSettingsModulePage({ page }) {
  const [values, setValues] = useState(getInitialValues)
  const [toast, setToast] = useState({ type: '', message: '' })

  const activeSectionKey = useMemo(() => {
    const found = settingSections.find((section) => section.title === page)
    return found?.key || settingSections[0].key
  }, [page])

  useEffect(() => {
    localStorage.setItem(SYSTEM_SETTINGS_STORAGE_KEY, JSON.stringify({ values }))
  }, [values])

  useEffect(() => {
    if (!page) return
    const matched = settingSections.find((section) => section.title === page)
    if (!matched) return
    const timer = setTimeout(() => {
      document.getElementById(matched.key)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
    return () => clearTimeout(timer)
  }, [page])

  const showSaved = (message) => {
    setToast({ type: 'success', message })
    setTimeout(() => setToast({ type: '', message: '' }), 1500)
  }

  const updateValue = (sectionKey, field, value) => {
    setValues((prev) => ({
      ...prev,
      [sectionKey]: {
        ...(prev[sectionKey] || {}),
        [field]: value
      }
    }))
  }

  const saveSection = (section) => {
    if (section.key === 'date_format') {
      const format = values.date_format?.format
      if (format) setDateFormat(format)
    }
    showSaved(`${section.title} saved`)
  }

  const saveAll = () => {
    const format = values.date_format?.format
    if (format) setDateFormat(format)
    showSaved('All system settings saved')
  }

  const renderFields = (section) => {
    const current = values[section.key] || {}

    switch (section.key) {
      case 'general_settings':
        return (
          <div className="form-grid">
            <FormInput label="App Name" value={current.appName || ''} onChange={(e) => updateValue(section.key, 'appName', e.target.value)} />
            <FormInput label="Support Email" type="email" value={current.supportEmail || ''} onChange={(e) => updateValue(section.key, 'supportEmail', e.target.value)} />
          </div>
        )
      case 'email_settings':
        return (
          <div className="form-grid">
            <FormInput label="SMTP Host" value={current.smtpHost || ''} onChange={(e) => updateValue(section.key, 'smtpHost', e.target.value)} />
            <FormInput label="SMTP Port" type="number" value={current.smtpPort ?? 587} onChange={(e) => updateValue(section.key, 'smtpPort', Number(e.target.value))} />
          </div>
        )
      case 'sms_settings':
        return (
          <div className="form-grid">
            <FormInput label="Provider" value={current.provider || ''} onChange={(e) => updateValue(section.key, 'provider', e.target.value)} />
            <FormInput label="Sender ID" value={current.senderId || ''} onChange={(e) => updateValue(section.key, 'senderId', e.target.value)} />
          </div>
        )
      case 'whatsapp_settings':
        return (
          <div className="form-grid">
            <FormInput label="Provider" value={current.provider || ''} onChange={(e) => updateValue(section.key, 'provider', e.target.value)} />
            <FormInput label="Phone Number ID" value={current.phoneNumberId || ''} onChange={(e) => updateValue(section.key, 'phoneNumberId', e.target.value)} />
          </div>
        )
      case 'notification_templates':
        return <FormInput label="Welcome Template" value={current.welcome || ''} onChange={(e) => updateValue(section.key, 'welcome', e.target.value)} />
      case 'timezone_settings':
        return (
          <FilterDropdown
            label="Timezone"
            value={current.timezone || 'Asia/Kolkata'}
            onChange={(value) => updateValue(section.key, 'timezone', value)}
            options={[
              { value: 'Asia/Kolkata', label: 'Asia/Kolkata' },
              { value: 'UTC', label: 'UTC' },
              { value: 'America/New_York', label: 'America/New_York' },
              { value: 'Europe/London', label: 'Europe/London' }
            ]}
          />
        )
      case 'currency_settings':
        return (
          <FilterDropdown
            label="Currency"
            value={current.currency || 'INR'}
            onChange={(value) => updateValue(section.key, 'currency', value)}
            options={[
              { value: 'INR', label: 'INR' },
              { value: 'USD', label: 'USD' },
              { value: 'EUR', label: 'EUR' },
              { value: 'GBP', label: 'GBP' }
            ]}
          />
        )
      case 'language_settings':
        return (
          <FilterDropdown
            label="Default Language"
            value={current.defaultLanguage || 'en'}
            onChange={(value) => updateValue(section.key, 'defaultLanguage', value)}
            options={[
              { value: 'en', label: 'English' },
              { value: 'hi', label: 'Hindi' }
            ]}
          />
        )
      case 'theme_management':
        return (
          <FilterDropdown
            label="Theme"
            value={current.theme || 'light'}
            onChange={(value) => updateValue(section.key, 'theme', value)}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'system', label: 'System Default' }
            ]}
          />
        )
      case 'branding_settings':
        return <FormInput label="Primary Color" type="color" value={current.primaryColor || '#4f67f7'} onChange={(e) => updateValue(section.key, 'primaryColor', e.target.value)} />
      case 'date_format':
        return (
          <FilterDropdown
            label="Date Format"
            value={current.format || 'DD-MM-YYYY'}
            onChange={(value) => updateValue(section.key, 'format', value)}
            options={[
              { value: 'DD-MM-YYYY', label: 'DD-MM-YYYY' },
              { value: 'MM-DD-YYYY', label: 'MM-DD-YYYY' },
              { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' }
            ]}
          />
        )
      case 'file_upload_limits':
        return <FormInput label="Max Upload Size (MB)" type="number" value={current.maxMb ?? 25} onChange={(e) => updateValue(section.key, 'maxMb', Number(e.target.value))} />
      case 'maintenance_mode':
        return (
          <FilterDropdown
            label="Maintenance Mode"
            value={current.enabled ? 'enabled' : 'disabled'}
            onChange={(value) => updateValue(section.key, 'enabled', value === 'enabled')}
            options={[
              { value: 'disabled', label: 'Disabled' },
              { value: 'enabled', label: 'Enabled' }
            ]}
          />
        )
      case 'application_version':
        return <FormInput label="Application Version" value={current.version || ''} onChange={(e) => updateValue(section.key, 'version', e.target.value)} />
      default:
        return null
    }
  }

  const sectionSummary = [
    { label: 'Sections', value: settingSections.length },
    { label: 'Active Section', value: settingSections.find((section) => section.key === activeSectionKey)?.title || 'General Settings' },
    { label: 'Storage Key', value: 'Local frontend state' }
  ]

  return (
    <section className="section-layout system-settings-page">
      <PageHeader
        title="System Settings"
        description="All platform settings are organized into stacked sections on one page."
        breadcrumb={['Super Admin', 'System Settings']}
        primaryActionLabel="Save All"
        onPrimaryAction={saveAll}
      />

      {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

      <div className="panel system-settings-hero-panel">
        <div>
          <h3>One-page settings workspace</h3>
          <p style={{ color: 'var(--muted)', margin: '8px 0 0' }}>
            No tabs, no switching. Everything is visible in dedicated sections so the page is easier to scan and update.
          </p>
        </div>
        <div className="system-settings-summary">
          {sectionSummary.map((item) => (
            <div key={item.label} className="system-settings-summary-item">
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="system-settings-stack">
        {settingSections.map((section) => (
          <article key={section.key} id={section.key} className="panel system-settings-section-card">
            <div className="panel-head system-settings-section-head">
              <div>
                <h3>{section.title}</h3>
                <p>{section.description}</p>
              </div>
              <Button variant="ghost" onClick={() => saveSection(section)}>Save Section</Button>
            </div>
            {renderFields(section)}
          </article>
        ))}
      </div>
    </section>
  )
}

export default SystemSettingsModulePage
