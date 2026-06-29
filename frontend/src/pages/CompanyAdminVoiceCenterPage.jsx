import VoiceCenterPage from './common/VoiceCenterPage'
import CompanyAdminComplaintBoxPage from './CompanyAdminComplaintBoxPage'
import CompanyAdminFeedbackPage from './CompanyAdminFeedbackPage'
import CompanyAdminGrievancePage from './CompanyAdminGrievancePage'

function CompanyAdminVoiceCenterPage() {
  return (
    <VoiceCenterPage
      title="Voice Center"
      portalLabel="Company Admin"
      description="Review feedback, grievances, and complaint records from one focused company workspace."
      basePath="/admin/voice"
      renderers={{
        feedback: CompanyAdminFeedbackPage,
        grievance: CompanyAdminGrievancePage,
        'complaint-box': CompanyAdminComplaintBoxPage
      }}
    />
  )
}

export default CompanyAdminVoiceCenterPage
