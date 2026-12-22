import * as React from 'react'
import { Link } from 'react-router-dom'
import { Search, Copy, ArrowRightLeft, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { complaintsApi, departmentsApi } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { StatusBadge, PriorityBadge, LanguageBadge, LoadingScreen, EmptyState } from '@/components/shared/badges'
import type { Complaint, ComplaintCluster, Department } from '@/types'

export function AdminComplaintsPage({ portalPrefix }: { portalPrefix: '/admin/super' | '/admin/department' }) {
  const [items, setItems] = React.useState<Complaint[]>([])
  const [clusters, setClusters] = React.useState<ComplaintCluster[]>([])
  const [departments, setDepartments] = React.useState<Department[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const [loading, setLoading] = React.useState(true)

  const [search, setSearch] = React.useState('')
  const [priority, setPriority] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [departmentId, setDepartmentId] = React.useState('')
  const [overdueOnly, setOverdueOnly] = React.useState(false)
  const [correctedOnly, setCorrectedOnly] = React.useState(false)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [cRes, clRes] = await Promise.all([
        complaintsApi.list({
          search: search || undefined,
          priority: priority || undefined,
          status: status || undefined,
          department_id: portalPrefix === '/admin/super' ? departmentId || undefined : undefined,
          overdue: overdueOnly ? true : undefined,
          routing_corrected: correctedOnly ? true : undefined,
          page,
          page_size: 15,
        }),
        complaintsApi.listClusters().catch(() => ({ data: [] as ComplaintCluster[] })),
      ])
      setItems(cRes.data.data || [])
      setTotal(cRes.data.total || 0)
      setTotalPages(cRes.data.total_pages || 1)
      setClusters(clRes.data || [])
    } finally {
      setLoading(false)
    }
  }, [search, priority, status, departmentId, overdueOnly, correctedOnly, page, portalPrefix])

  React.useEffect(() => {
    if (portalPrefix === '/admin/super') {
      departmentsApi.list().then((res) => setDepartments(res.data || [])).catch(() => {})
    }
  }, [portalPrefix])

  React.useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          {portalPrefix === '/admin/super' ? 'All Municipal Complaints' : 'Department Complaints'} ({total})
        </h2>
        <p className="text-sm text-muted-foreground">
          Inspect AI classifications, correct misrouted departments, and review semantic duplicate clusters.
        </p>
      </div>

      <Tabs defaultValue="list" className="space-y-4">
        <TabsList>
          <TabsTrigger value="list">All Complaints ({total})</TabsTrigger>
          <TabsTrigger value="clusters">
            <Copy className="mr-1.5 h-3.5 w-3.5" /> Duplicate Clusters ({clusters.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search ID, title, ward..." className="pl-9 h-9 text-sm" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value) }} />
              </div>
              {portalPrefix === '/admin/super' && (
                <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" value={departmentId} onChange={(e) => { setPage(1); setDepartmentId(e.target.value) }}>
                  <option value="">All Departments</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              )}
              <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" value={priority} onChange={(e) => { setPage(1); setPriority(e.target.value) }}>
                <option value="">All Priorities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }}>
                <option value="">All Statuses</option>
                <option value="submitted">Submitted</option>
                <option value="classified">Classified</option>
                <option value="assigned">Assigned</option>
                <option value="acknowledged">Acknowledged</option>
                <option value="in_progress">In Progress</option>
                <option value="reassigned">Reassigned</option>
                <option value="reopened">Reopened</option>
                <option value="resolved">Resolved</option>
                <option value="citizen_feedback">Feedback</option>
                <option value="rejected">Rejected</option>
              </select>
              <Button variant={overdueOnly ? 'destructive' : 'outline'} size="sm" onClick={() => { setPage(1); setOverdueOnly((v) => !v) }}>
                <AlertTriangle className="mr-1 h-3.5 w-3.5" /> Overdue
              </Button>
              <Button variant={correctedOnly ? 'warning' : 'outline'} size="sm" onClick={() => { setPage(1); setCorrectedOnly((v) => !v) }}>
                <ArrowRightLeft className="mr-1 h-3.5 w-3.5" /> Corrected
              </Button>
            </CardContent>
          </Card>

          {loading ? (
            <LoadingScreen />
          ) : items.length === 0 ? (
            <EmptyState title="No complaints found" description="Try relaxing your filters." />
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tracking ID</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Officer</TableHead>
                    <TableHead>Lang</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Link to={`${portalPrefix}/complaints/${c.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                          {c.tracking_id}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-[260px]">
                        <Link to={`${portalPrefix}/complaints/${c.id}`} className="font-medium text-sm hover:underline block truncate">
                          {c.title}
                        </Link>
                        <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                          <span>{c.ward || 'General'}</span>
                          {c.routing_corrected_at && <span className="text-amber-700 font-medium">• Rerouted</span>}
                          {c.cluster_id && <span className="text-blue-700 font-medium">• Clustered</span>}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">{c.department?.name || '-'}</TableCell>
                      <TableCell className="text-xs">{c.assigned_officer?.full_name || 'Unassigned'}</TableCell>
                      <TableCell><LanguageBadge code={c.language} /></TableCell>
                      <TableCell><PriorityBadge priority={c.priority} /></TableCell>
                      <TableCell><StatusBadge status={c.status} /></TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{formatDate(c.created_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex items-center justify-between p-4 border-t text-xs text-muted-foreground">
                <span>Page {page} of {totalPages}</span>
                <div className="flex gap-1.5">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                  <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
                </div>
              </div>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="clusters" className="space-y-4">
          {clusters.length === 0 ? (
            <EmptyState title="No duplicate clusters detected" description="Similar complaints within the same locality will appear grouped here." />
          ) : (
            clusters.map((cl) => (
              <Card key={cl.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base">{cl.summary || `${cl.category_name} Cluster`}</CardTitle>
                    <span className="rounded-full bg-blue-100 text-blue-800 px-2.5 py-0.5 text-xs font-semibold">
                      {cl.complaint_count} linked reports
                    </span>
                  </div>
                  <CardDescription>
                    {cl.category_name} • {cl.department_name} • Locality: {cl.location_cluster || 'General'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="divide-y">
                  {(cl.complaints || []).map((m) => (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <Link to={`${portalPrefix}/complaints/${m.id}`} className="font-mono text-xs font-semibold text-primary hover:underline mr-2">
                          {m.tracking_id}
                        </Link>
                        <span className="font-medium">{m.title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {m.similarity_score != null && (
                          <span className="text-xs rounded bg-muted px-2 py-0.5 font-mono">{Math.round(m.similarity_score * 100)}%</span>
                        )}
                        <StatusBadge status={m.status} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
