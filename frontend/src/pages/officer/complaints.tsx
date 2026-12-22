import * as React from 'react'
import { Link } from 'react-router-dom'
import { Search, AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { complaintsApi } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { formatDateTime } from '@/lib/utils'
import { StatusBadge, PriorityBadge, LanguageBadge, LoadingScreen, EmptyState } from '@/components/shared/badges'
import type { Complaint } from '@/types'

interface OfficerComplaintsProps {
  mode: 'all' | 'tasks' | 'overdue'
}

export function OfficerComplaintsPage({ mode }: OfficerComplaintsProps) {
  const { user } = useAuth()
  const [items, setItems] = React.useState<Complaint[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [priority, setPriority] = React.useState('')
  const [loading, setLoading] = React.useState(true)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await complaintsApi.list({
        search: search || undefined,
        priority: priority || undefined,
        assigned_officer_id: mode === 'tasks' ? user?.id : undefined,
        overdue: mode === 'overdue' ? true : undefined,
        page,
        page_size: 15,
      })
      setItems(res.data.data || [])
      setTotal(res.data.total || 0)
      setTotalPages(res.data.total_pages || 1)
    } finally {
      setLoading(false)
    }
  }, [search, priority, mode, user?.id, page])

  React.useEffect(() => {
    load()
  }, [load])

  const heading =
    mode === 'overdue' ? 'Overdue SLA Complaints' : mode === 'tasks' ? 'My Assigned Tasks' : 'Department & Assigned Complaints'

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          {mode === 'overdue' && <AlertTriangle className="h-6 w-6 text-red-600" />}
          {heading} ({total})
        </h2>
        <p className="text-sm text-muted-foreground">Click any tracking ID to review AI summary, update status, upload evidence, or request reassignment.</p>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search tracking ID, title, ward..."
              className="pl-9"
              value={search}
              onChange={(e) => { setPage(1); setSearch(e.target.value) }}
            />
          </div>
          <select
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            value={priority}
            onChange={(e) => { setPage(1); setPriority(e.target.value) }}
          >
            <option value="">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingScreen />
      ) : items.length === 0 ? (
        <EmptyState title="No complaints found" description="No complaints match the current filter." />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tracking ID</TableHead>
                <TableHead>Issue & AI Summary</TableHead>
                <TableHead>Lang</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>SLA Deadline</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link to={`/officer/complaints/${c.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                      {c.tracking_id}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-[320px]">
                    <Link to={`/officer/complaints/${c.id}`} className="font-medium text-sm hover:underline block truncate">
                      {c.title}
                    </Link>
                    <p className="text-xs text-muted-foreground truncate">
                      {c.ward || 'General'} • {c.translated_description || c.description}
                    </p>
                  </TableCell>
                  <TableCell><LanguageBadge code={c.language} /></TableCell>
                  <TableCell><PriorityBadge priority={c.priority} /></TableCell>
                  <TableCell><StatusBadge status={c.status} /></TableCell>
                  <TableCell className={`text-xs whitespace-nowrap ${c.is_overdue ? 'text-red-600 font-semibold' : 'text-muted-foreground'}`}>
                    {c.sla_deadline ? formatDateTime(c.sla_deadline) : '-'}
                  </TableCell>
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
    </div>
  )
}
