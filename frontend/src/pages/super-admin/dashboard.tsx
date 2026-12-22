import * as React from 'react'
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Copy,
  GitBranch,
  Sparkles,
  Download,
  Timer,
  Filter,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { analyticsApi, categoriesApi, departmentsApi } from '@/lib/api'
import { StatsCard, PriorityBadge, LoadingScreen } from '@/components/shared/badges'
import type { AIInsight, ComplaintCategory, DashboardStats, Department } from '@/types'

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#6366f1', '#ec4899', '#14b8a6', '#f97316', '#64748b']

export function SuperAdminDashboard({ scopedToDepartment = false }: { scopedToDepartment?: boolean }) {
  const [stats, setStats] = React.useState<DashboardStats | null>(null)
  const [insights, setInsights] = React.useState<AIInsight[]>([])
  const [departments, setDepartments] = React.useState<Department[]>([])
  const [categories, setCategories] = React.useState<ComplaintCategory[]>([])
  const [loading, setLoading] = React.useState(true)

  // Interactive filters
  const [departmentId, setDepartmentId] = React.useState('')
  const [categoryId, setCategoryId] = React.useState('')
  const [priority, setPriority] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [ward, setWard] = React.useState('')

  const loadData = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = {
        department_id: departmentId || undefined,
        category_id: categoryId || undefined,
        priority: priority || undefined,
        status: status || undefined,
        ward: ward || undefined,
      }
      const [sRes, iRes] = await Promise.all([
        analyticsApi.getDashboardStats(params),
        analyticsApi.getAIInsights({ department_id: departmentId || undefined }),
      ])
      setStats(sRes.data)
      setInsights(iRes.data || [])
    } catch {
      toast.error('Failed to load analytics')
    } finally {
      setLoading(false)
    }
  }, [departmentId, categoryId, priority, status, ward])

  React.useEffect(() => {
    Promise.all([departmentsApi.list(), categoriesApi.list()])
      .then(([d, c]) => {
        setDepartments(d.data || [])
        setCategories(c.data || [])
      })
      .catch(() => {})
  }, [])

  React.useEffect(() => {
    loadData()
  }, [loadData])

  const handleExport = async (type: 'csv' | 'json') => {
    try {
      const res = await analyticsApi.exportReport(type, {
        department_id: departmentId || undefined,
        priority: priority || undefined,
        status: status || undefined,
        ward: ward || undefined,
      })
      const blob = new Blob([res.data], { type: type === 'csv' ? 'text/csv' : 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `janmitra_report.${type}`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Exported ${type.toUpperCase()} report`)
    } catch {
      toast.error('Report export failed')
    }
  }

  const routingAccuracy = stats
    ? (100 - (stats.routing_stats.correction_rate || 0)).toFixed(1)
    : '0.0'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {scopedToDepartment ? 'Department Analytics & Insights' : 'Global Command Dashboard'}
          </h2>
          <p className="text-sm text-muted-foreground">
            Live civic grievance analytics, AI insights, SLA compliance, and routing accuracy computed directly from database records.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
            <Download className="mr-1.5 h-4 w-4" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('json')}>
            <Download className="mr-1.5 h-4 w-4" /> Export JSON
          </Button>
        </div>
      </div>

      {/* Filters bar */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Filter className="h-3.5 w-3.5" /> Filters
          </span>
          {!scopedToDepartment && (
            <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
          <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="classified">Classified</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="citizen_feedback">Feedback Given</option>
            <option value="reopened">Reopened</option>
          </select>
          <Input
            placeholder="Ward (e.g. Ward 5)"
            className="h-9 w-36 text-xs"
            value={ward}
            onChange={(e) => setWard(e.target.value)}
          />
          {(departmentId || categoryId || priority || status || ward) && (
            <Button variant="ghost" size="sm" onClick={() => { setDepartmentId(''); setCategoryId(''); setPriority(''); setStatus(''); setWard('') }}>
              Reset
            </Button>
          )}
        </CardContent>
      </Card>

      {loading || !stats ? (
        <LoadingScreen label="Computing analytics from database..." />
      ) : (
        <>
          {/* KPI Row */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3.5">
            <StatsCard title="Total" value={stats.total_complaints} icon={FileText} tone="blue" />
            <StatsCard title="Pending" value={stats.pending_complaints} icon={Clock} tone="amber" />
            <StatsCard title="In Progress" value={stats.in_progress_complaints} icon={Timer} tone="indigo" />
            <StatsCard title="Resolved" value={stats.resolved_complaints} icon={CheckCircle2} tone="green" />
            <StatsCard title="Overdue" value={stats.overdue_complaints} icon={AlertTriangle} tone="red" />
            <StatsCard
              title="Duplicates"
              value={`${stats.duplicate_stats.duplicate_percentage}%`}
              subtitle={`${stats.duplicate_stats.total_clusters} clusters`}
              icon={Copy}
              tone="slate"
            />
            <StatsCard
              title="AI Routing Acc."
              value={`${routingAccuracy}%`}
              subtitle={`${stats.routing_stats.corrected_routings} corrected`}
              icon={GitBranch}
              tone="green"
            />
          </div>

          {/* AI Insights Panel */}
          <Card className="border-indigo-200 dark:border-indigo-900">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" /> Live AI Insights Panel
              </CardTitle>
              <CardDescription>
                Actionable patterns derived automatically from real complaint records (avg resolution time: <strong>{stats.avg_resolution_time_hours} hrs</strong>).
              </CardDescription>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
              {insights.length === 0 ? (
                <p className="text-sm text-muted-foreground">No insights available for the selected filters.</p>
              ) : (
                insights.map((ins) => (
                  <div key={ins.id} className="rounded-lg border bg-card p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold leading-snug">{ins.title}</p>
                      <PriorityBadge priority={ins.severity} />
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{ins.description}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Charts Row 1 */}
          <div className="grid lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="text-base">Monthly Complaint Trends</CardTitle>
                <CardDescription>Submitted vs resolved grievances by month</CardDescription>
              </CardHeader>
              <CardContent className="h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.monthly_trends}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Area type="monotone" dataKey="count" name="Total Complaints" stroke="#2563eb" fill="#2563eb" fillOpacity={0.18} />
                    <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" fill="#10b981" fillOpacity={0.22} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="text-base">Category Distribution</CardTitle>
                <CardDescription>Share of complaints across civic categories</CardDescription>
              </CardHeader>
              <CardContent className="h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={stats.category_distribution} dataKey="count" nameKey="category_name" cx="50%" cy="50%" innerRadius={58} outerRadius={92} paddingAngle={2}>
                      {stats.category_distribution.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 2 */}
          <div className="grid lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle className="text-base">Department Workload & Resolution</CardTitle>
                <CardDescription>Assigned, resolved, and overdue counts per department</CardDescription>
              </CardHeader>
              <CardContent className="h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.department_performance} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                    <XAxis type="number" allowDecimals={false} fontSize={12} />
                    <YAxis type="category" dataKey="department_name" width={130} fontSize={11} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="total_assigned" name="Total" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="overdue" name="Overdue" fill="#ef4444" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle className="text-base">SLA Compliance by Category (%)</CardTitle>
                <CardDescription>Percentage of complaints resolved or progressing within SLA</CardDescription>
              </CardHeader>
              <CardContent className="h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.sla_compliance}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                    <XAxis dataKey="category_name" fontSize={10} angle={-18} textAnchor="end" height={58} />
                    <YAxis domain={[0, 100]} fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="compliance_rate" name="SLA Compliance %" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
