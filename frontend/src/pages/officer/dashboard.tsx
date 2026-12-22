import * as React from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, AlertTriangle, CheckCircle2, Clock, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card'
import { complaintsApi } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { formatDateTime } from '@/lib/utils'
import { StatsCard, StatusBadge, PriorityBadge, LanguageBadge, LoadingScreen, EmptyState } from '@/components/shared/badges'
import type { Complaint } from '@/types'

export function OfficerDashboard() {
  const { user } = useAuth()
  const [complaints, setComplaints] = React.useState<Complaint[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    complaintsApi
      .list({ page: 1, page_size: 100 })
      .then((res) => setComplaints(res.data.data || []))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingScreen label="Loading officer workbench..." />

  const mine = complaints.filter((c) => c.assigned_officer_id === user?.id)
  const active = mine.filter((c) => !['resolved', 'citizen_feedback', 'rejected'].includes(c.status))
  const overdue = active.filter((c) => c.is_overdue)
  const resolved = mine.filter((c) => ['resolved', 'citizen_feedback'].includes(c.status))

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Officer Workbench</h2>
        <p className="text-sm text-muted-foreground">
          Review AI-summarized grievances, accept assignments, upload resolution evidence, and meet SLA deadlines.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Assigned to Me" value={mine.length} icon={ClipboardList} tone="blue" />
        <StatsCard title="Active Queue" value={active.length} icon={Clock} tone="indigo" />
        <StatsCard title="Overdue SLA" value={overdue.length} icon={AlertTriangle} tone="red" />
        <StatsCard title="Resolved" value={resolved.length} icon={CheckCircle2} tone="green" />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg">Priority Action Queue</CardTitle>
            <CardDescription>Open complaints assigned to you or awaiting action in your department</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/officer/complaints">View all <ArrowRight className="ml-1 h-4 w-4" /></Link>
          </Button>
        </CardHeader>
        <CardContent>
          {complaints.filter((c) => !['resolved', 'citizen_feedback', 'rejected'].includes(c.status)).length === 0 ? (
            <EmptyState title="Queue is clear" description="All assigned grievances are resolved." />
          ) : (
            <div className="divide-y">
              {complaints
                .filter((c) => !['resolved', 'citizen_feedback', 'rejected'].includes(c.status))
                .slice(0, 8)
                .map((c) => (
                  <Link
                    key={c.id}
                    to={`/officer/complaints/${c.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 px-2 hover:bg-muted/40 rounded-lg transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">{c.tracking_id}</span>
                        <LanguageBadge code={c.language} />
                        {c.is_overdue && (
                          <span className="rounded-full bg-red-600 text-white px-2 py-0.5 text-[10px] font-semibold">OVERDUE</span>
                        )}
                      </div>
                      <p className="font-medium text-sm truncate">{c.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.ward || 'General'} • SLA: {c.sla_deadline ? formatDateTime(c.sla_deadline) : '-'}
                        {c.ai_classification?.problem_description ? ` • AI: ${c.ai_classification.problem_description.slice(0, 70)}...` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <PriorityBadge priority={c.priority} />
                      <StatusBadge status={c.status} />
                    </div>
                  </Link>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
