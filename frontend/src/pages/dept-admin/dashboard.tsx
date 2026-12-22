import * as React from 'react'
import { Link } from 'react-router-dom'
import { FileText, Clock, AlertTriangle, CheckCircle2, UserCheck, ArrowRight } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card'
import { analyticsApi, complaintsApi } from '@/lib/api'
import { StatsCard, StatusBadge, PriorityBadge, LoadingScreen } from '@/components/shared/badges'
import type { Complaint, DashboardStats, AIInsight } from '@/types'

export function DepartmentAdminDashboard() {
  const [stats, setStats] = React.useState<DashboardStats | null>(null)
  const [complaints, setComplaints] = React.useState<Complaint[]>([])
  const [insights, setInsights] = React.useState<AIInsight[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    Promise.all([
      analyticsApi.getDashboardStats(),
      complaintsApi.list({ page: 1, page_size: 10 }),
      analyticsApi.getAIInsights(),
    ])
      .then(([s, c, i]) => {
        setStats(s.data)
        setComplaints(c.data.data || [])
        setInsights(i.data || [])
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading || !stats) return <LoadingScreen label="Loading department metrics..." />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Department Overview</h2>
          <p className="text-sm text-muted-foreground">Monitor workload, assign officers, track SLA compliance, and fix misrouted cases.</p>
        </div>
        <Button asChild>
          <Link to="/admin/department/assign"><UserCheck className="mr-1.5 h-4 w-4" /> Assign Officers</Link>
        </Button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatsCard title="Total" value={stats.total_complaints} icon={FileText} tone="blue" />
        <StatsCard title="Pending" value={stats.pending_complaints} icon={Clock} tone="amber" />
        <StatsCard title="In Progress" value={stats.in_progress_complaints} icon={Clock} tone="indigo" />
        <StatsCard title="Resolved" value={stats.resolved_complaints} icon={CheckCircle2} tone="green" />
        <StatsCard title="Overdue SLA" value={stats.overdue_complaints} icon={AlertTriangle} tone="red" />
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">Monthly Trend</CardTitle>
            <CardDescription>Complaints received vs resolved (avg resolution: {stats.avg_resolution_time_hours}h)</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.monthly_trends}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Total" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Department AI Insights</CardTitle>
            <CardDescription>Computed from live database records</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {insights.length === 0 ? (
              <p className="text-sm text-muted-foreground">No anomalies flagged for this department yet.</p>
            ) : (
              insights.slice(0, 4).map((ins) => (
                <div key={ins.id} className="rounded-lg border p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold">{ins.title}</p>
                    <PriorityBadge priority={ins.severity} />
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{ins.description}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent Department Complaints</CardTitle>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/admin/department/complaints">View all <ArrowRight className="ml-1 h-4 w-4" /></Link>
          </Button>
        </CardHeader>
        <CardContent className="divide-y">
          {complaints.slice(0, 6).map((c) => (
            <Link key={c.id} to={`/admin/department/complaints/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-muted/40 px-2 rounded">
              <div className="min-w-0 flex-1">
                <span className="font-mono text-xs font-semibold text-primary mr-2">{c.tracking_id}</span>
                <span className="text-sm font-medium">{c.title}</span>
                <p className="text-xs text-muted-foreground">Officer: {c.assigned_officer?.full_name || 'Unassigned'} • {c.ward || 'General'}</p>
              </div>
              <div className="flex items-center gap-2">
                <PriorityBadge priority={c.priority} />
                <StatusBadge status={c.status} />
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
