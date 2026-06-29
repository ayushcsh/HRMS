import CompanyAdminReportsPage from './CompanyAdminReportsPage'
import * as hrReportsApi from '../api/hrReportsApi'

function HrReportsPage() {
  return (
    <CompanyAdminReportsPage
      title="HR Reports"
      breadcrumb={['HR Portal', 'Reports']}
      reportApi={hrReportsApi}
      exportPrefix="hr-report"
    />
  )
}

export default HrReportsPage
