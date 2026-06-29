import { useMemo } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { CircleAlert, Inbox, MessageSquareText } from 'lucide-react'

const tabAliases = {
  feedback: 'feedback',
  grievance: 'grievance',
  'complaint-box': 'complaint-box',
  complaint: 'complaint-box'
}

const tabs = [
  {
    key: 'feedback',
    label: 'Feedback',
    eyebrow: 'Suggestions',
    description: 'Capture ideas, concerns, and appreciation in one lightweight review queue.',
    icon: MessageSquareText
  },
  {
    key: 'grievance',
    label: 'Grievance',
    eyebrow: 'Employee issues',
    description: 'Track formal employee issues with ownership, priority, and resolution flow.',
    icon: CircleAlert
  },
  {
    key: 'complaint-box',
    label: 'Complaint Box',
    eyebrow: 'Sensitive cases',
    description: 'Handle complaints separately while keeping them close to the wider voice workflow.',
    icon: Inbox
  }
]

const resolveActiveTab = (pathname, routeTab) => {
  const fromRoute = tabAliases[String(routeTab || '').toLowerCase()]
  if (fromRoute) return fromRoute
  if (pathname.includes('complaint-box')) return 'complaint-box'
  if (pathname.includes('grievance')) return 'grievance'
  return 'feedback'
}

function VoiceCenterPage({ title, description, portalLabel, basePath, renderers }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { voiceTab } = useParams()
  const activeTab = resolveActiveTab(location.pathname, voiceTab)
  const activeConfig = useMemo(() => tabs.find((tab) => tab.key === activeTab) || tabs[0], [activeTab])
  const ActivePanel = renderers[activeTab] || renderers.feedback

  return (
    <section className="section-layout voice-center-page">
      <div className="voice-center-hero panel">
        <div>
          <span className="voice-center-kicker">{portalLabel}</span>
          <h2>One place for employee voice</h2>
          <p>{description}</p>
        </div>
        <div className="voice-center-summary">
          <strong>{activeConfig.label}</strong>
          <span>{activeConfig.eyebrow}</span>
        </div>
      </div>

      <div className="voice-switch-panel" role="tablist" aria-label={`${title} sections`}>
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = tab.key === activeTab
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`voice-switch-card ${isActive ? 'active' : ''}`}
              onClick={() => navigate(`${basePath}/${tab.key}`)}
            >
              <span className="voice-switch-icon"><Icon size={18} /></span>
              <span className="voice-switch-copy">
                <strong>{tab.label}</strong>
                <small>{tab.description}</small>
              </span>
            </button>
          )
        })}
      </div>

      <div className="voice-center-content">
        <ActivePanel />
      </div>
    </section>
  )
}

export default VoiceCenterPage
