import * as React from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Search, Landmark, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { complaintsApi } from '@/lib/api'
import { formatDateTime } from '@/lib/utils'
import { StatusBadge, PriorityBadge, LanguageBadge } from '@/components/shared/badges'
import { ComplaintTimeline } from '@/components/shared/complaint-timeline'
import { LeafletMapViewer } from '@/components/shared/leaflet-map'
import type { Complaint } from '@/types'

const WORKFLOW_STEPS = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'classified', label: 'Classified' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'acknowledged', label: 'Acknowledged' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'citizen_feedback', label: 'Feedback' },
]

export function TrackComplaintPage({ publicLayout = false }: { publicLayout?: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [queryId, setQueryId] = React.useState(searchParams.get('id') || '')
  const [complaint, setComplaint] = React.useState<Complaint | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [notFound, setNotFound] = React.useState(false)

  const lookup = React.useCallback(async (tid: string) => {
    const clean = tid.trim().toUpperCase()
    if (!clean) return
    setLoading(true)
    setNotFound(false)
    try {
      const res = await complaintsApi.getTracking(clean)
      setComplaint(res.data)
    } catch {
      setComplaint(null)
      setNotFound(true)
      toast.error(`No complaint found with tracking ID ${clean}`)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    const idParam = searchParams.get('id')
    if (idParam) {
      setQueryId(idParam)
      lookup(idParam)
    }
  }, [searchParams, lookup])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSearchParams({ id: queryId.trim().toUpperCase() })
    lookup(queryId)
  }

  const currentIdx = complaint
    ? WORKFLOW_STEPS.findIndex((s) => s.key === complaint.status)
    : -1

  const body = (
    <div className="space-y-6 max-w-4xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>Track Complaint Status</CardTitle>
          <CardDescription>
            Enter your unique JanMitra tracking ID to view live classification, routing, and resolution history.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder="e.g. JM-2026-R12001"
              className="font-mono uppercase"
            />
            <Button type="submit" loading={loading}>
              <Search className="mr-1.5 h-4 w-4" /> Track
            </Button>
          </form>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="text-muted-foreground self-center">Try demo IDs:</span>
            {['JM-2026-R12001', 'JM-2026-W50001', 'JM-2026-RC001', 'JM-2026-RS001'].map((demoId) => (
              <button
                key={demoId}
                type="button"
                onClick={() => { setQueryId(demoId); setSearchParams({ id: demoId }); lookup(demoId) }}
                className="font-mono rounded border bg-muted/50 px-2 py-0.5 hover:border-primary hover:text-primary"
              >
                {demoId}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {notFound && (
        <Card className="p-8 text-center text-muted-foreground">
          No complaint matched that tracking ID. Please double-check the format (e.g. <code>JM-2026-R12001</code>).
        </Card>
      )}

      {complaint && (
        <div className="space-y-5">
          <Card>
            <CardContent className="p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary">{complaint.tracking_id}</span>
                    <StatusBadge status={complaint.status} />
                    <PriorityBadge priority={complaint.priority} />
                    <LanguageBadge code={complaint.language} />
                  </div>
                  <h3 className="text-xl font-bold mt-2">{complaint.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    {complaint.category?.name} • {complaint.department?.name} • Submitted {formatDateTime(complaint.created_at)}
                  </p>
                </div>
              </div>

              {/* Workflow Progress Bar */}
              <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 pt-2">
                {WORKFLOW_STEPS.map((step, i) => {
                  const done = currentIdx >= i || (complaint.status === 'reassigned' && i <= 2) || (complaint.status === 'reopened' && i === 0)
                  return (
                    <div key={step.key} className="text-center space-y-1">
                      <div className={`mx-auto h-7 w-7 rounded-full flex items-center justify-center text-xs font-semibold ${done ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                        {done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                      </div>
                      <p className={`text-[11px] leading-tight ${done ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>{step.label}</p>
                    </div>
                  )
                })}
              </div>

              {complaint.language !== 'en' && complaint.translated_description && (
                <div className="rounded-lg bg-muted/50 p-3 text-xs">
                  <strong className="text-primary">Translated Summary:</strong> {complaint.translated_description}
                </div>
              )}

              {complaint.sla_deadline && (
                <p className="text-xs text-muted-foreground">
                  Estimated SLA Deadline: <strong className="text-foreground">{formatDateTime(complaint.sla_deadline)}</strong>
                  {complaint.resolved_at && <> • Resolved: <strong className="text-emerald-700">{formatDateTime(complaint.resolved_at)}</strong></>}
                </p>
              )}
            </CardContent>
          </Card>

          {complaint.latitude != null && complaint.longitude != null && (
            <Card>
              <CardHeader><CardTitle className="text-base">Pinned Location</CardTitle></CardHeader>
              <CardContent>
                <LeafletMapViewer
                  markers={[{ id: complaint.id, lat: complaint.latitude, lng: complaint.longitude, title: complaint.tracking_id, subtitle: complaint.location_address || '' }]}
                  height="220px"
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Workflow History</CardTitle></CardHeader>
            <CardContent>
              <ComplaintTimeline history={complaint.history || []} />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )

  if (!publicLayout) return body

  return (
    <div className="min-h-screen bg-transparent">
      <header className="border-b border-white/60 dark:border-white/10 bg-white/50 dark:bg-slate-900/45 backdrop-blur-xl shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <Landmark className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold">JanMitra AI</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild><Link to="/"><ArrowLeft className="mr-1 h-4 w-4" /> Home</Link></Button>
            <Button size="sm" asChild><Link to="/login">Sign In</Link></Button>
          </div>
        </div>
      </header>
      <main className="p-4 sm:p-8">{body}</main>
    </div>
  )
}
