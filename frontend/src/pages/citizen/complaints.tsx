import * as React from 'react'
import { Link } from 'react-router-dom'
import { Search, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { complaintsApi } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { StatusBadge, PriorityBadge, LanguageBadge, LoadingScreen, EmptyState } from '@/components/shared/badges'
import type { Complaint } from '@/types'

export function CitizenComplaintsPage() {
  const [items, setItems] = React.useState<Complaint[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [loading, setLoading] = React.useState(true)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await complaintsApi.list({
        search: search || undefined,
        status: status || undefined,
        page,
        page_size: 12,
      })
      setItems(res.data.data || [])
      setTotal(res.data.total || 0)
      setTotalPages(res.data.total_pages || 1)
    } finally {
      setLoading(false)
    }
  }, [search, status, page])

  React.useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">My Complaints ({total})</h2>
          <p className="text-sm text-muted-foreground">View history, status progress, feedback, and reopen options.</p>
        </div>
        <Button asChild>
          <Link to="/citizen/submit"><Plus className="mr-1.5 h-4 w-4" /> New Complaint</Link>
        </Button>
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
            value={status}
            onChange={(e) => { setPage(1); setStatus(e.target.value) }}
          >
            <option value="">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="classified">Classified</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="citizen_feedback">Feedback Given</option>
            <option value="reopened">Reopened</option>
            <option value="rejected">Rejected</option>
          </select>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingScreen />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching complaints"
          description="Try clearing filters or submit a new grievance."
          action={<Button asChild><Link to="/citizen/submit">Submit Complaint</Link></Button>}
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tracking ID</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Department</TableHead>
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
                    <Link to={`/citizen/complaints/${c.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                      {c.tracking_id}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-[260px]">
                    <Link to={`/citizen/complaints/${c.id}`} className="font-medium hover:underline block truncate">
                      {c.title}
                    </Link>
                    {c.ward && <span className="text-xs text-muted-foreground">{c.ward}</span>}
                  </TableCell>
                  <TableCell className="text-xs">{c.department?.name || '-'}</TableCell>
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
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
