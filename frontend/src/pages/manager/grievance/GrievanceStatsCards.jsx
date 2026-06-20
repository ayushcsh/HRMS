import StatCard from '../../../components/ui/StatCard'
import LoadingSkeleton from '../../../components/ui/LoadingSkeleton'
import { AlertTriangle, Archive, CheckCircle2, Clock3, LoaderCircle } from 'lucide-react'

function GrievanceStatsCards({ rows = [], loading = false }) {
  if (loading) return <LoadingSkeleton rows={2} />

  const total = rows.length
  const open = rows.filter((item) => item.status === 'Open').length
  const inProgress = rows.filter((item) => item.status === 'In Progress').length
  const resolved = rows.filter((item) => item.status === 'Resolved').length
  const closed = rows.filter((item) => item.status === 'Closed').length

  const cards = [
    { title: 'Total Grievances', value: String(total), trend: 'All records', trendTone: 'info', icon: Archive },
    { title: 'Open', value: String(open), trend: 'Needs action', trendTone: 'danger', icon: AlertTriangle },
    { title: 'In Progress', value: String(inProgress), trend: 'Being reviewed', trendTone: 'warning', icon: LoaderCircle },
    { title: 'Resolved', value: String(resolved), trend: 'Completed', trendTone: 'success', icon: CheckCircle2 },
    { title: 'Closed', value: String(closed), trend: 'Closed records', trendTone: 'neutral', icon: Clock3 }
  ]

  return (
    <div className="stats-grid premium-stats-grid grievance-stats-grid">
      {cards.map((card) => <StatCard key={card.title} {...card} />)}
    </div>
  )
}

export default GrievanceStatsCards
