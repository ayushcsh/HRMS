import VoiceCenterPage from './common/VoiceCenterPage'
import HrComplaintBoxPage from './HrComplaintBoxPage'
import HrFeedbackPage from './HrFeedbackPage'
import HrGrievancePage from './HrGrievancePage'

function HrVoiceCenterPage() {
  return (
    <VoiceCenterPage
      title="Voice Center"
      portalLabel="HR Portal"
      description="Switch between HR feedback, grievance, and complaint queues without leaving the workspace."
      basePath="/hr/voice"
      renderers={{
        feedback: HrFeedbackPage,
        grievance: HrGrievancePage,
        'complaint-box': HrComplaintBoxPage
      }}
    />
  )
}

export default HrVoiceCenterPage
