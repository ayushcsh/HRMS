import VoiceCenterPage from '../common/VoiceCenterPage'
import ManagerComplaintBoxPage from './complaint-box/ManagerComplaintBoxPage'
import ManagerFeedbackPage from './feedback/ManagerFeedbackPage'
import ManagerGrievancePage from './grievance/ManagerGrievancePage'

function ManagerVoiceCenterPage() {
  return (
    <VoiceCenterPage
      title="Voice Center"
      portalLabel="Manager Portal"
      description="Submit and review feedback, grievances, and complaints from one streamlined manager workspace."
      basePath="/manager/voice"
      renderers={{
        feedback: ManagerFeedbackPage,
        grievance: ManagerGrievancePage,
        'complaint-box': ManagerComplaintBoxPage
      }}
    />
  )
}

export default ManagerVoiceCenterPage
