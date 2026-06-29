import { useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import DataTable from '../../components/ui/DataTable'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import FormInput from '../../components/ui/FormInput'
import FilterDropdown from '../../components/ui/FilterDropdown'
import { navItems } from '../../data/dashboardData'
import {
  createAIUsageLog,
  createAutomationRule,
  getAIInsights,
  listAISettings,
  listAIUsageLogs,
  listAutomationRules,
  saveAISetting,
  updateAutomationRule
} from '../../api/aiCenterApi'

const fallbackInsightTypes = ['AI Dashboard', 'AI Attendance Insights', 'AI Attrition Prediction', 'AI Payroll Analytics', 'AI Usage Analytics']
const fallbackAutomationTypes = ['AI Chatbot', 'AI Auto Reports', 'AI Automation Rules']
const fallbackRiskTypes = ['AI Fraud Detection']

const initialSettings = {
  providerMode: 'internal',
  modelMode: 'balanced',
  autoReportFrequency: 'weekly',
  chatbotTone: 'professional',
  fraudSensitivity: 'medium',
  enabledModules: [...fallbackInsightTypes, ...fallbackAutomationTypes, ...fallbackRiskTypes],
  dailyUsageLimit: 1000,
  monthlyBudgetLimit: 0,
  retainUsageLogsDays: 180,
  allowSensitiveDataInPrompts: false,
  requireHumanApprovalForAutomation: true
}

const emptyRuleForm = {
  name: '',
  module: 'AI Automation Rules',
  trigger: '',
  action: '',
  enabled: true
}

function CheckField({ label, checked, onChange }) {
  return (
    <label className="form-input-wrap" style={{ minWidth: 220 }}>
      <span>{label}</span>
      <input type="checkbox" checked={Boolean(checked)} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}

function AICenterModulePage({ page }) {
  const { pathname } = useLocation()
  const [toast, setToast] = useState({ type: '', message: '' })
  const [insights, setInsights] = useState({})
  const [logs, setLogs] = useState([])
  const [rules, setRules] = useState([])
  const [settings, setSettings] = useState(initialSettings)
  const [insightTypes, setInsightTypes] = useState(fallbackInsightTypes)
  const [automationTypes, setAutomationTypes] = useState(fallbackAutomationTypes)
  const [riskTypes, setRiskTypes] = useState(fallbackRiskTypes)
  const [loading, setLoading] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [runningModule, setRunningModule] = useState('')
  const [ruleModal, setRuleModal] = useState(false)
  const [editRuleId, setEditRuleId] = useState('')
  const [selectedInsightType, setSelectedInsightType] = useState('AI Dashboard')
  const [selectedAutomationType, setSelectedAutomationType] = useState('AI Chatbot')
  const [selectedRiskType, setSelectedRiskType] = useState('AI Fraud Detection')
  const [ruleForm, setRuleForm] = useState(emptyRuleForm)

  const activeGroup = useMemo(() => {
    if (page && insightTypes.includes(page)) return 'Insights'
    if (page && automationTypes.includes(page)) return 'Automation'
    if (page && riskTypes.includes(page)) return 'Risk'
    return 'Insights'
  }, [page, insightTypes, automationTypes, riskTypes])

  const activeModule = activeGroup === 'Insights'
    ? selectedInsightType
    : activeGroup === 'Automation'
      ? selectedAutomationType
      : selectedRiskType

  const aiModule = navItems.find((item) => item.label === 'AI Center')
  const aiGroupTabs = useMemo(() => ([
    {
      label: 'Insights',
      path: aiModule?.children.find((child) => insightTypes.includes(child.label))?.path || '',
      active: activeGroup === 'Insights'
    },
    {
      label: 'Automation',
      path: aiModule?.children.find((child) => automationTypes.includes(child.label))?.path || '',
      active: activeGroup === 'Automation'
    },
    {
      label: 'Risk',
      path: aiModule?.children.find((child) => riskTypes.includes(child.label))?.path || '',
      active: activeGroup === 'Risk'
    }
  ]), [activeGroup, aiModule, insightTypes, automationTypes, riskTypes])

  const activeGroupChildren = useMemo(() => {
    const groupTypes = activeGroup === 'Insights' ? insightTypes : activeGroup === 'Automation' ? automationTypes : riskTypes
    return groupTypes.map((type) => ({
      label: type,
      path: aiModule?.children.find((child) => child.label === type)?.path || ''
    }))
  }, [activeGroup, aiModule, insightTypes, automationTypes, riskTypes])

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast({ type: '', message: '' }), 2200)
  }

  const loadLogs = async () => {
    const response = await listAIUsageLogs({ page: 1, limit: 100 })
    setLogs(response?.items || [])
  }

  const loadRules = async () => {
    const response = await listAutomationRules()
    setRules(response?.items || [])
  }

  const loadInsight = async (moduleName = activeModule, showSuccess = false) => {
    if (!moduleName) return
    setRunningModule(moduleName)
    try {
      const response = await getAIInsights(moduleName)
      if (response?.data) {
        setInsights((prev) => ({ ...prev, [moduleName]: response.data }))
      }
      await loadLogs()
      if (showSuccess) showToast('success', response?.message || `${moduleName} refreshed`)
    } catch (error) {
      showToast('error', error?.response?.data?.message || `Failed to load ${moduleName}`)
    } finally {
      setRunningModule('')
    }
  }

  const loadWorkspace = async () => {
    setLoading(true)
    try {
      const [settingsResponse, logsResponse, rulesResponse] = await Promise.all([
        listAISettings(),
        listAIUsageLogs({ page: 1, limit: 100 }),
        listAutomationRules()
      ])
      const settingsData = settingsResponse?.data || {}
      const modules = settingsData.modules || {}
      setSettings(settingsData.value || initialSettings)
      setInsightTypes(modules.insights?.length ? modules.insights : fallbackInsightTypes)
      setAutomationTypes(modules.automation?.length ? modules.automation : fallbackAutomationTypes)
      setRiskTypes(modules.risk?.length ? modules.risk : fallbackRiskTypes)
      setLogs(logsResponse?.items || [])
      setRules(rulesResponse?.items || [])
    } catch (error) {
      showToast('error', error?.response?.data?.message || 'Failed to load AI Center')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadWorkspace()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!page) return
    if (insightTypes.includes(page)) setSelectedInsightType(page)
    if (automationTypes.includes(page)) setSelectedAutomationType(page)
    if (riskTypes.includes(page)) setSelectedRiskType(page)
  }, [page, insightTypes, automationTypes, riskTypes])

  useEffect(() => {
    if (activeGroup === 'Automation') return
    if (insights[activeModule]) return
    loadInsight(activeModule)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGroup, activeModule])

  const saveSettings = async () => {
    setSavingSettings(true)
    try {
      const response = await saveAISetting({ value: settings })
      setSettings(response?.data?.value || settings)
      showToast('success', response?.message || 'AI settings saved')
    } catch (error) {
      showToast('error', error?.response?.data?.message || 'Failed to save AI settings')
    } finally {
      setSavingSettings(false)
    }
  }

  const logUsage = async (moduleName, action = 'RUN_AI') => {
    setRunningModule(moduleName)
    try {
      const response = await createAIUsageLog({ module: moduleName, action, usageCount: 1 })
      if (response?.data) setLogs((prev) => [response.data, ...prev])
      showToast('success', response?.message || `${moduleName} usage logged`)
    } catch (error) {
      showToast('error', error?.response?.data?.message || `Failed to log ${moduleName}`)
    } finally {
      setRunningModule('')
    }
  }

  const runAutomation = async () => {
    await logUsage(selectedAutomationType, selectedAutomationType === 'AI Chatbot' ? 'RUN_ASSIST' : 'RUN_AUTOMATION')
  }

  const runRiskScan = async () => {
    await loadInsight(selectedRiskType, true)
  }

  const visibleInsight = insights[selectedInsightType]
  const visibleRiskInsight = insights[selectedRiskType]

  const usageCols = [
    { key: 'module', label: 'Module' },
    { key: 'action', label: 'Action' },
    { key: 'usageCount', label: 'Count' },
    { key: 'actor', label: 'Actor' },
    { key: 'status', label: 'Status' },
    { key: 'dateTime', label: 'Date/Time' }
  ]

  const usageRows = useMemo(() => logs
    .filter((item) => {
      if (activeGroup === 'Insights') return insightTypes.includes(item.module)
      if (activeGroup === 'Automation') return automationTypes.includes(item.module)
      return riskTypes.includes(item.module)
    })
    .map((item) => ({ ...item, dateTime: item.dateTime ? new Date(item.dateTime).toLocaleString() : '-' })), [logs, activeGroup, insightTypes, automationTypes, riskTypes])

  const ruleCols = [
    { key: 'name', label: 'Rule' },
    { key: 'module', label: 'Module' },
    { key: 'trigger', label: 'Trigger' },
    { key: 'action', label: 'Action' },
    { key: 'enabled', label: 'Status' }
  ]

  const ruleRows = useMemo(() => rules.map((item) => ({
    ...item,
    enabled: item.enabled ? 'active' : 'inactive'
  })), [rules])

  const openRuleModal = (row = null) => {
    if (row) {
      setEditRuleId(row.id)
      setRuleForm({
        name: row.name || '',
        module: row.module || 'AI Automation Rules',
        trigger: row.trigger || '',
        action: row.action || '',
        enabled: row.enabled === 'active' || row.enabled === true
      })
    } else {
      setEditRuleId('')
      setRuleForm({ ...emptyRuleForm, module: selectedAutomationType === 'AI Automation Rules' ? selectedAutomationType : 'AI Automation Rules' })
    }
    setRuleModal(true)
  }

  const saveRule = async () => {
    if (!ruleForm.name || !ruleForm.trigger || !ruleForm.action) {
      showToast('error', 'Name, trigger, and action are required')
      return
    }

    try {
      const response = editRuleId
        ? await updateAutomationRule(editRuleId, ruleForm)
        : await createAutomationRule(ruleForm)
      if (response?.data) {
        setRules((prev) => editRuleId
          ? prev.map((item) => (item.id === editRuleId ? response.data : item))
          : [response.data, ...prev])
      } else {
        await loadRules()
      }
      showToast('success', response?.message || 'Automation rule saved')
      setRuleModal(false)
      setEditRuleId('')
      setRuleForm(emptyRuleForm)
    } catch (error) {
      showToast('error', error?.response?.data?.message || 'Failed to save automation rule')
    }
  }

  const renderInsightCard = (insight, emptyTitle) => (
    <div className="panel" style={{ marginBottom: 10 }}>
      {!insight ? (
        <p style={{ color: 'var(--muted)', margin: 0 }}>{emptyTitle}</p>
      ) : (
        <>
          <strong>{insight.module}</strong>
          <p style={{ color: 'var(--muted)' }}>
            Score: {insight.score} | Trend: {insight.trend} | Confidence: {insight.confidence}%
          </p>
          <ul style={{ marginTop: 6 }}>
            {(insight.highlights || []).map((highlight, idx) => <li key={`${insight.id}-${idx}`}>{highlight}</li>)}
          </ul>
          <p style={{ color: 'var(--muted)', marginTop: 10 }}>
            Generated: {insight.generatedAt ? new Date(insight.generatedAt).toLocaleString() : '-'}
          </p>
        </>
      )}
    </div>
  )

  return (
    <section className="section-layout ai-center-page">
      <PageHeader
        title={activeModule}
        description="AI insights, usage, and automation are backed by MongoDB and platform activity data."
        breadcrumb={['Super Admin', 'AI Center', activeGroup]}
        primaryActionLabel={loading || runningModule === activeModule ? 'Refreshing...' : 'Refresh'}
        onPrimaryAction={() => activeGroup === 'Automation' ? loadWorkspace() : loadInsight(activeModule, true)}
      />

      {toast.message ? <div className={`toast toast-${toast.type}`}>{toast.message}</div> : null}

      <div className="workspace-nav ai-center-workspace-nav" aria-label="AI Center category navigation">
        {aiGroupTabs.map((tab) => (
          <NavLink
            key={tab.label}
            to={tab.path || pathname}
            className={({ isActive }) => `workspace-nav-chip ${isActive || tab.active ? 'active' : ''}`}
          >
            {tab.label.toUpperCase()}
          </NavLink>
        ))}
      </div>

      <div className="workspace-subnav ai-center-workspace-subnav" aria-label="AI Center module navigation">
        {activeGroupChildren.map((item) => (
          <NavLink
            key={item.label}
            to={item.path || pathname}
            className={({ isActive }) => `workspace-nav-chip ${isActive ? 'active' : ''}`}
          >
            {item.label}
          </NavLink>
        ))}
      </div>

      <div className="panel">
        <div className="form-grid">
          <FilterDropdown
            label="Provider Mode"
            value={settings.providerMode}
            onChange={(value) => setSettings((prev) => ({ ...prev, providerMode: value }))}
            options={[
              { value: 'internal', label: 'Internal Analytics' },
              { value: 'openai', label: 'OpenAI Ready' },
              { value: 'custom', label: 'Custom Provider' }
            ]}
          />
          <FilterDropdown
            label="Model Mode"
            value={settings.modelMode}
            onChange={(value) => setSettings((prev) => ({ ...prev, modelMode: value }))}
            options={[
              { value: 'fast', label: 'Fast' },
              { value: 'balanced', label: 'Balanced' },
              { value: 'accurate', label: 'Accurate' }
            ]}
          />
          <FormInput label="Daily Usage Limit" type="number" value={String(settings.dailyUsageLimit ?? '')} onChange={(event) => setSettings((prev) => ({ ...prev, dailyUsageLimit: Number(event.target.value) }))} />
          <FormInput label="Retain Logs (Days)" type="number" value={String(settings.retainUsageLogsDays ?? '')} onChange={(event) => setSettings((prev) => ({ ...prev, retainUsageLogsDays: Number(event.target.value) }))} />
        </div>
        <div className="filters-row" style={{ marginTop: 10 }}>
          <CheckField label="Require Approval for Automation" checked={settings.requireHumanApprovalForAutomation} onChange={(value) => setSettings((prev) => ({ ...prev, requireHumanApprovalForAutomation: value }))} />
          <CheckField label="Allow Sensitive Prompt Data" checked={settings.allowSensitiveDataInPrompts} onChange={(value) => setSettings((prev) => ({ ...prev, allowSensitiveDataInPrompts: value }))} />
          <Button onClick={saveSettings} disabled={savingSettings}>{savingSettings ? 'Saving...' : 'Save AI Settings'}</Button>
        </div>
      </div>

      {activeGroup === 'Insights' ? (
        <>
          <div className="panel">
            <div className="form-grid">
              <FilterDropdown label="Insight Module" value={selectedInsightType} onChange={setSelectedInsightType} options={insightTypes.map((item) => ({ value: item, label: item }))} />
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h3>Insight Result</h3>
              <Button onClick={() => loadInsight(selectedInsightType, true)} disabled={runningModule === selectedInsightType}>
                {runningModule === selectedInsightType ? 'Running...' : 'Generate Insight'}
              </Button>
            </div>
            {renderInsightCard(visibleInsight, 'Generate an insight to view the latest result.')}
          </div>

          <div className="panel">
            <h3>AI Usage Analytics</h3>
            <DataTable columns={usageCols} rows={usageRows} loading={loading} showActions={false} emptyTitle="No usage logs found" />
          </div>
        </>
      ) : null}

      {activeGroup === 'Automation' ? (
        <>
          <div className="panel">
            <div className="form-grid">
              <FilterDropdown label="Automation Module" value={selectedAutomationType} onChange={setSelectedAutomationType} options={automationTypes.map((item) => ({ value: item, label: item }))} />
              <FilterDropdown label="Auto Report Frequency" value={settings.autoReportFrequency} onChange={(value) => setSettings((prev) => ({ ...prev, autoReportFrequency: value }))} options={[{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }]} />
              <FormInput label="Chatbot Tone" value={settings.chatbotTone || ''} onChange={(event) => setSettings((prev) => ({ ...prev, chatbotTone: event.target.value }))} />
            </div>
            <div className="actions-row" style={{ marginTop: 10 }}>
              <Button onClick={saveSettings} disabled={savingSettings}>{savingSettings ? 'Saving...' : 'Save Settings'}</Button>
              <Button variant="ghost" onClick={runAutomation} disabled={Boolean(runningModule)}>
                {runningModule === selectedAutomationType ? 'Running...' : `Run ${selectedAutomationType}`}
              </Button>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h3>AI Automation Rules</h3>
              <Button onClick={() => openRuleModal()}>Add Rule</Button>
            </div>
            <DataTable
              columns={ruleCols}
              rows={ruleRows}
              showDeleteAction={false}
              onView={openRuleModal}
              onEdit={openRuleModal}
              emptyTitle="No automation rules found"
            />
          </div>

          <div className="panel">
            <h3>Automation Usage Logs</h3>
            <DataTable columns={usageCols} rows={usageRows} loading={loading} showActions={false} emptyTitle="No automation logs found" />
          </div>
        </>
      ) : null}

      {activeGroup === 'Risk' ? (
        <>
          <div className="panel">
            <div className="form-grid">
              <FilterDropdown label="Risk Module" value={selectedRiskType} onChange={setSelectedRiskType} options={riskTypes.map((item) => ({ value: item, label: item }))} />
              <FilterDropdown label="Fraud Sensitivity" value={settings.fraudSensitivity} onChange={(value) => setSettings((prev) => ({ ...prev, fraudSensitivity: value }))} options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }]} />
            </div>
            <div className="actions-row" style={{ marginTop: 10 }}>
              <Button onClick={runRiskScan} disabled={runningModule === selectedRiskType}>{runningModule === selectedRiskType ? 'Scanning...' : 'Run Risk Scan'}</Button>
              <Button variant="ghost" onClick={saveSettings} disabled={savingSettings}>{savingSettings ? 'Saving...' : 'Save Risk Settings'}</Button>
            </div>
          </div>

          <div className="panel">
            <h3>Risk Result</h3>
            {renderInsightCard(visibleRiskInsight, 'Run a risk scan to view fraud signals.')}
          </div>

          <div className="panel">
            <h3>Risk Activity Logs</h3>
            <DataTable columns={usageCols} rows={usageRows} loading={loading} showActions={false} emptyTitle="No risk logs found" />
          </div>
        </>
      ) : null}

      <Modal open={ruleModal} title={editRuleId ? 'Update Automation Rule' : 'Create Automation Rule'} onClose={() => { setRuleModal(false); setEditRuleId('') }}>
        <div className="form-grid">
          <FormInput label="Name" value={ruleForm.name} onChange={(event) => setRuleForm((prev) => ({ ...prev, name: event.target.value }))} />
          <FilterDropdown label="Module" value={ruleForm.module} onChange={(value) => setRuleForm((prev) => ({ ...prev, module: value }))} options={[...insightTypes, ...automationTypes, ...riskTypes].map((item) => ({ value: item, label: item }))} />
          <FormInput label="Trigger" value={ruleForm.trigger} onChange={(event) => setRuleForm((prev) => ({ ...prev, trigger: event.target.value }))} />
          <FormInput label="Action" value={ruleForm.action} onChange={(event) => setRuleForm((prev) => ({ ...prev, action: event.target.value }))} />
          <FilterDropdown label="Status" value={ruleForm.enabled ? 'enabled' : 'disabled'} onChange={(value) => setRuleForm((prev) => ({ ...prev, enabled: value === 'enabled' }))} options={[{ value: 'enabled', label: 'Enabled' }, { value: 'disabled', label: 'Disabled' }]} />
        </div>
        <div className="actions-row">
          <Button onClick={saveRule}>{editRuleId ? 'Update Rule' : 'Save Rule'}</Button>
        </div>
      </Modal>
    </section>
  )
}

export default AICenterModulePage
