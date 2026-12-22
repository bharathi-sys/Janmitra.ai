import * as React from 'react'
import { Link } from 'react-router-dom'
import { FileText, Clock, CheckCircle2, AlertCircle, Plus, Search, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card'
import { complaintsApi } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { formatDate } from '@/lib/utils'
import { StatsCard, StatusBadge, PriorityBadge, LanguageBadge, LoadingScreen, EmptyState } from '@/components/shared/badges'
import type { Complaint } from '@/types'

export function CitizenDashboard() {
  const { user } = useAuth()
  const [complaints, setComplaints] = React.useState<Complaint[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    complaintsApi
      .list({ page: 1, page_size: 50 })
      .then((res) => setComplaints(res.data.data || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingScreen label="Loading your complaints..." />

  const total = complaints.length
  const pending = complaints.filter((c) => ['submitted', 'ai_processing', 'classified', 'assigned', 'reopened'].includes(c.status)).length
  const inProgress = complaints.filter((c) => ['acknowledged', 'in_progress', 'reassigned'].includes(c.status)).length
  const resolved = complaints.filter((c) => ['resolved', 'citizen_feedback'].includes(c.status)).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Welcome, {user?.full_name}</h2>
          <p className="text-sm text-muted-foreground">Submit grievances in your preferred language and monitor real-time department resolution.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to="/citizen/track"><Search className="mr-1.5 h-4 w-4" /> Track by ID</Link>
          </Button>
          <Button asChild>
            <Link to="/citizen/submit"><Plus className="mr-1.5 h-4 w-4" /> Submit Complaint</Link>
          </Button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Total Submitted" value={total} icon={FileText} tone="blue" />
        <StatsCard title="Pending Review" value={pending} icon={AlertCircle} tone="amber" />
        <StatsCard title="In Progress" value={inProgress} icon={Clock} tone="indigo" />
        <StatsCard title="Resolved" value={resolved} icon={CheckCircle2} tone="green" />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg">Recent Complaints</CardTitle>
            <CardDescription>Your latest submissions and live AI routing status</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/citizen/complaints">View all <ArrowRight className="ml-1 h-4 w-4" /></Link>
          </Button>
        </CardHeader>
        <CardContent>
          {complaints.length === 0 ? (
            <EmptyState
              title="No complaints yet"
              description="Submit your first civic grievance in English, Telugu, Hindi, Tamil, or another regional language."
              action={<Button asChild><Link to="/citizen/submit">Submit Complaint</Link></Button>}
            />
          ) : (
            <div className="divide-y">
              {complaints.slice(0, 6).map((c) => (
                <Link
                  key={c.id}
                  to={`/citizen/complaints/${c.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 hover:bg-muted/40 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">{c.tracking_id}</span>
                      <LanguageBadge code={c.language} />
                      <span className="text-xs text-muted-foreground">{formatDate(c.created_at)}</span>
                    </div>
                    <p className="font-medium text-sm mt-1 truncate">{c.title}</p>
                    <p className="text-xs text-muted-foreground">{c.department?.name || 'Routing...'} • {c.category?.name}</p>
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
