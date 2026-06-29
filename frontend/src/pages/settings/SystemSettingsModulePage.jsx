import { useEffect, useState } from 'react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import FilterDropdown from '../../components/ui/FilterDropdown'
import FormInput from '../../components/ui/FormInput'
import { listSystemSettings, saveSystemSetting } from '../../api/systemSettingsApi'
import { setDateFormat } from '../../utils/dateFormat'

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
  general_settings: { appName: 'HRMS Pro', supportEmail: 'support@hrmspro.com', supportPhone: '', businessEmail: '' },
  email_settings: { enabled: false, smtpHost: 'smtp.gmail.com', smtpPort: 587, smtpUser: '', smtpPassword: '', fromEmail: 'no-reply@hrmspro.com', fromName: 'HRMS Pro', secure: false },
  sms_settings: { enabled: false, provider: 'Twilio', senderId: 'HRMS', accountSid: '', apiKey: '' },
  whatsapp_settings: { enabled: false, provider: 'Meta Cloud API', phoneNumberId: 'WHATSAPP-001', businessAccountId: '', accessToken: '' },
  notification_templates: { welcome: 'Welcome to HRMS. Your account is now active.', passwordReset: 'Use the secure reset link to update your password.', invoiceGenerated: 'A new invoice is available in your billing workspace.', maintenanceNotice: 'The platform is currently under scheduled maintenance.' },
  timezone_settings: { timezone: 'Asia/Kolkata' },
  currency_settings: { currency: 'INR' },
  language_settings: { defaultLanguage: 'en' },
  theme_management: { theme: 'light' },
  branding_settings: { primaryColor: '#4f67f7', logoUrl: '', faviconUrl: '' },
  date_format: { format: 'DD-MM-YYYY' },
  file_upload_limits: { maxMb: 25, allowedFileTypes: 'pdf,doc,docx,xls,xlsx,png,jpg,jpeg' },
  maintenance_mode: { enabled: false, message: 'The platform is currently under scheduled maintenance. Please try again later.', startsAt: '', endsAt: '' },
  application_version: { version: 'v2.1.0', releaseChannel: 'stable' }
}

const mergeSettings = (next = {}) => Object.entries(initialValues).reduce((acc, [sectionKey, defaults]) => {
  acc[sectionKey] = { ...defaults, ...(next?.[sectionKey] || {}) }
  return acc
}, {})

const toDateTimeLocal = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16)
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function SystemSettingsModulePage({ page }) {
  const [values, setValues] = useState(() => mergeSettings(initialValues))
  const [toast, setToast] = useState({ type: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [savingKey, setSavingKey] = useState('')

  useEffect(() => {
    if (!page) return
    const matched = settingSections.find((section) => section.title === page)
    if (!matched) return
    const timer = setTimeout(() => {
      document.getElementById(matched.key)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
    return () => clearTimeout(timer)
  }, [page])

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast({ type: '', message: '' }), 1800)
  }

  const applySettingsPayload = (payload = {}) => {
    const data = payload.data || {}
    const nextValues = mergeSettings(data.settingsBySection || {})
    setValues(nextValues)
    const format = nextValues.date_format?.format
    if (format) setDateFormat(format)
  }

  useEffect(() => {
    let mounted = true
    const loadSettings = async () => {
      setLoading(true)
      try {
        const payload = await listSystemSettings()
        if (mounted) applySettingsPayload(payload)
      } catch (error) {
        if (mounted) showToast('error', error?.response?.data?.message || 'Failed to load system settings')
      } finally {
        if (mounted) setLoading(false)
      }
    }
    loadSettings()
    return () => {
      mounted = false
    }
  }, [])

  const updateValue = (sectionKey, field, value) => {
    setValues((prev) => ({
      ...prev,
      [sectionKey]: {
        ...(prev[sectionKey] || {}),
        [field]: value
      }
    }))
  }

  const saveSection = async (section) => {
    if (savingKey) return
    setSavingKey(section.key)
    try {
      const payload = await saveSystemSetting({ sectionKey: section.key, value: values[section.key] || {} })
      applySettingsPayload(payload)
      showToast('success', payload.message || `${section.title} saved`)
    } catch (error) {
      showToast('error', error?.response?.data?.message || `Failed to save ${section.title}`)
    } finally {
      setSavingKey('')
    }
  }

  const saveAll = async () => {
    if (savingKey) return
    setSavingKey('all')
    try {
      const payload = await saveSystemSetting({ settingsBySection: values })
      applySettingsPayload(payload)
      showToast('success', payload.message || 'All system settings saved')
    } catch (error) {
      showToast('error', error?.response?.data?.message || 'Failed to save system settings')
    } finally {
      setSavingKey('')
    }
  }

  const renderFields = (section) => {
    const current = values[section.key] || {}

    switch (section.key) {
      case 'general_settings':
        return (
          <div className="form-grid">
            <FormInput label="App Name" value={current.appName || ''} onChange={(e) => updateValue(section.key, 'appName', e.target.value)} />
            <FormInput label="Support Email" type="email" value={current.supportEmail || ''} onChange={(e) => updateValue(section.key, 'supportEmail', e.target.value)} />
            <FormInput label="Support Phone" value={current.supportPhone || ''} onChange={(e) => updateValue(section.key, 'supportPhone', e.target.value)} />
            <FormInput label="Business Email" type="email" value={current.businessEmail || ''} onChange={(e) => updateValue(section.key, 'businessEmail', e.target.value)} />
          </div>
        )
      case 'email_settings':
        return (
          <div className="form-grid">
            <FilterDropdown label="Email Delivery" value={current.enabled ? 'enabled' : 'disabled'} onChange={(value) => updateValue(section.key, 'enabled', value === 'enabled')} options={[{ value: 'disabled', label: 'Disabled' }, { value: 'enabled', label: 'Enabled' }]} />
            <FormInput label="SMTP Host" value={current.smtpHost || ''} onChange={(e) => updateValue(section.key, 'smtpHost', e.target.value)} />
            <FormInput label="SMTP Port" type="number" value={current.smtpPort ?? 587} onChange={(e) => updateValue(section.key, 'smtpPort', Number(e.target.value))} />
            <FormInput label="SMTP User" value={current.smtpUser || ''} onChange={(e) => updateValue(section.key, 'smtpUser', e.target.value)} />
            <FormInput label="SMTP Password / App Password" type="password" value={current.smtpPassword || ''} onChange={(e) => updateValue(section.key, 'smtpPassword', e.target.value)} />
            <FormInput label="From Email" type="email" value={current.fromEmail || ''} onChange={(e) => updateValue(section.key, 'fromEmail', e.target.value)} />
            <FormInput label="From Name" value={current.fromName || ''} onChange={(e) => updateValue(section.key, 'fromName', e.target.value)} />
            <FilterDropdown label="Secure TLS" value={current.secure ? 'enabled' : 'disabled'} onChange={(value) => updateValue(section.key, 'secure', value === 'enabled')} options={[{ value: 'disabled', label: 'Disabled' }, { value: 'enabled', label: 'Enabled' }]} />
          </div>
        )
      case 'sms_settings':
        return (
          <div className="form-grid">
            <FilterDropdown label="SMS Delivery" value={current.enabled ? 'enabled' : 'disabled'} onChange={(value) => updateValue(section.key, 'enabled', value === 'enabled')} options={[{ value: 'disabled', label: 'Disabled' }, { value: 'enabled', label: 'Enabled' }]} />
            <FormInput label="Provider" value={current.provider || ''} onChange={(e) => updateValue(section.key, 'provider', e.target.value)} />
            <FormInput label="Sender ID" value={current.senderId || ''} onChange={(e) => updateValue(section.key, 'senderId', e.target.value)} />
            <FormInput label="Account SID / Client ID" value={current.accountSid || ''} onChange={(e) => updateValue(section.key, 'accountSid', e.target.value)} />
            <FormInput label="API Key" type="password" value={current.apiKey || ''} onChange={(e) => updateValue(section.key, 'apiKey', e.target.value)} />
          </div>
        )
      case 'whatsapp_settings':
        return (
          <div className="form-grid">
            <FilterDropdown label="WhatsApp Delivery" value={current.enabled ? 'enabled' : 'disabled'} onChange={(value) => updateValue(section.key, 'enabled', value === 'enabled')} options={[{ value: 'disabled', label: 'Disabled' }, { value: 'enabled', label: 'Enabled' }]} />
            <FormInput label="Provider" value={current.provider || ''} onChange={(e) => updateValue(section.key, 'provider', e.target.value)} />
            <FormInput label="Phone Number ID" value={current.phoneNumberId || ''} onChange={(e) => updateValue(section.key, 'phoneNumberId', e.target.value)} />
            <FormInput label="Business Account ID" value={current.businessAccountId || ''} onChange={(e) => updateValue(section.key, 'businessAccountId', e.target.value)} />
            <FormInput label="Access Token" type="password" value={current.accessToken || ''} onChange={(e) => updateValue(section.key, 'accessToken', e.target.value)} />
          </div>
        )
      case 'notification_templates':
        return (
          <div className="form-grid">
            <FormInput label="Welcome Template" value={current.welcome || ''} onChange={(e) => updateValue(section.key, 'welcome', e.target.value)} />
            <FormInput label="Password Reset Template" value={current.passwordReset || ''} onChange={(e) => updateValue(section.key, 'passwordReset', e.target.value)} />
            <FormInput label="Invoice Template" value={current.invoiceGenerated || ''} onChange={(e) => updateValue(section.key, 'invoiceGenerated', e.target.value)} />
            <FormInput label="Maintenance Notice" value={current.maintenanceNotice || ''} onChange={(e) => updateValue(section.key, 'maintenanceNotice', e.target.value)} />
          </div>
        )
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
        return (
          <div className="form-grid">
            <FormInput label="Primary Color" type="color" value={current.primaryColor || '#4f67f7'} onChange={(e) => updateValue(section.key, 'primaryColor', e.target.value)} />
            <FormInput label="Logo URL" value={current.logoUrl || ''} onChange={(e) => updateValue(section.key, 'logoUrl', e.target.value)} />
            <FormInput label="Favicon URL" value={current.faviconUrl || ''} onChange={(e) => updateValue(section.key, 'faviconUrl', e.target.value)} />
          </div>
        )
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
        return (
          <div className="form-grid">
            <FormInput label="Max Upload Size (MB)" type="number" value={current.maxMb ?? 25} onChange={(e) => updateValue(section.key, 'maxMb', Number(e.target.value))} />
            <FormInput label="Allowed File Types" value={current.allowedFileTypes || ''} onChange={(e) => updateValue(section.key, 'allowedFileTypes', e.target.value)} />
          </div>
        )
      case 'maintenance_mode':
        return (
          <div className="form-grid">
            <FilterDropdown
              label="Maintenance Mode"
              value={current.enabled ? 'enabled' : 'disabled'}
              onChange={(value) => updateValue(section.key, 'enabled', value === 'enabled')}
              options={[
                { value: 'disabled', label: 'Disabled' },
                { value: 'enabled', label: 'Enabled' }
              ]}
            />
            <FormInput label="Maintenance Message" value={current.message || ''} onChange={(e) => updateValue(section.key, 'message', e.target.value)} />
            <FormInput label="Starts At" type="datetime-local" value={toDateTimeLocal(current.startsAt)} onChange={(e) => updateValue(section.key, 'startsAt', e.target.value)} />
            <FormInput label="Ends At" type="datetime-local" value={toDateTimeLocal(current.endsAt)} onChange={(e) => updateValue(section.key, 'endsAt', e.target.value)} />
          </div>
        )
      case 'application_version':
        return (
          <div className="form-grid">
            <FormInput label="Application Version" value={current.version || ''} onChange={(e) => updateValue(section.key, 'version', e.target.value)} />
            <FilterDropdown label="Release Channel" value={current.releaseChannel || 'stable'} onChange={(value) => updateValue(section.key, 'releaseChannel', value)} options={[{ value: 'stable', label: 'Stable' }, { value: 'beta', label: 'Beta' }, { value: 'internal', label: 'Internal' }]} />
          </div>
        )
      default:
        return null
    }
  }

  return (
    <section className="section-layout system-settings-page">
      <PageHeader
        title="System Settings"
        description="Persist platform configuration in MongoDB and apply operational controls from one place."
        breadcrumb={['Super Admin', 'System Settings']}
        primaryActionLabel={savingKey === 'all' ? 'Saving...' : 'Save All'}
        onPrimaryAction={saveAll}
      />

      {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

      <div className="system-settings-stack">
        {settingSections.map((section) => (
          <article key={section.key} id={section.key} className="panel system-settings-section-card">
            <div className="panel-head system-settings-section-head">
              <div>
                <h3>{section.title}</h3>
                <p>{section.description}</p>
              </div>
              <Button variant="ghost" disabled={loading || Boolean(savingKey)} onClick={() => saveSection(section)}>
                {savingKey === section.key ? 'Saving...' : 'Save Section'}
              </Button>
            </div>
            {renderFields(section)}
          </article>
        ))}
      </div>
    </section>
  )
}

export default SystemSettingsModulePage
