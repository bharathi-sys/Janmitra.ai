import * as React from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Sparkles,
  Languages,
  MapPin,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Star,
  RotateCcw,
  Upload,
  Copy,
  UserCheck,
  ArrowRightLeft,
  Send,
  FileImage,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { complaintsApi, departmentsApi, routingApi, usersApi } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { formatDateTime } from '@/lib/utils'
import { StatusBadge, PriorityBadge, LanguageBadge, LoadingScreen } from '@/components/shared/badges'
import { ComplaintTimeline } from '@/components/shared/complaint-timeline'
import { LeafletMapViewer } from '@/components/shared/leaflet-map'
import type { Complaint, ComplaintStatus, Department, DuplicateMatch, User } from '@/types'

const OFFICER_STATUSES: Array<{ value: ComplaintStatus; label: string }> = [
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
]

export function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [complaint, setComplaint] = React.useState<Complaint | null>(null)
  const [duplicates, setDuplicates] = React.useState<DuplicateMatch[]>([])
  const [departments, setDepartments] = React.useState<Department[]>([])
  const [officers, setOfficers] = React.useState<User[]>([])
  const [loading, setLoading] = React.useState(true)

  // Action form states
  const [newStatus, setNewStatus] = React.useState<ComplaintStatus>('in_progress')
  const [statusNotes, setStatusNotes] = React.useState('')
  const [progressNote, setProgressNote] = React.useState('')
  const [evidenceFile, setEvidenceFile] = React.useState<File | null>(null)
  const [evidenceDesc, setEvidenceDesc] = React.useState('')
  const [selectedOfficerId, setSelectedOfficerId] = React.useState('')
  const [assignNotes, setAssignNotes] = React.useState('')
  const [correctDeptId, setCorrectDeptId] = React.useState('')
  const [correctReason, setCorrectReason] = React.useState('')
  const [reassignReqReason, setReassignReqReason] = React.useState('')
  const [rating, setRating] = React.useState(5)
  const [fbComment, setFbComment] = React.useState('')
  const [reopenReason, setReopenReason] = React.useState('')
  const [busy, setBusy] = React.useState(false)

  const isCitizen = user?.role === 'citizen'
  const isOfficer = user?.role === 'officer'
  const isDeptAdmin = user?.role === 'department_admin'
  const isSuperAdmin = user?.role === 'super_admin'
  const isStaff = isOfficer || isDeptAdmin || isSuperAdmin

  const loadAll = React.useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const res = await complaintsApi.get(id)
      const c = res.data
      setComplaint(c)
      setCorrectDeptId(c.department_id || '')
      setSelectedOfficerId(c.assigned_officer_id || '')

      const [dupRes] = await Promise.all([
        complaintsApi.getDuplicates(id).catch(() => ({ data: [] as DuplicateMatch[] })),
      ])
      setDuplicates(dupRes.data || [])

      if (isDeptAdmin || isSuperAdmin) {
        const [deptRes, offRes] = await Promise.all([
          departmentsApi.list().catch(() => ({ data: [] as Department[] })),
          usersApi.getOfficers(isDeptAdmin && user?.department_id ? user.department_id : c.department_id || undefined).catch(() => ({ data: [] as User[] })),
        ])
        setDepartments(deptRes.data || [])
        setOfficers(offRes.data || [])
      }
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to load complaint')
    } finally {
      setLoading(false)
    }
  }, [id, isDeptAdmin, isSuperAdmin, user?.department_id])

  React.useEffect(() => {
    loadAll()
  }, [loadAll])

  if (loading) return <LoadingScreen label="Loading complaint details..." />
  if (!complaint) {
    return (
      <Card className="p-8 text-center">
        <p className="text-muted-foreground">Complaint not found or access denied.</p>
        <Button className="mt-4" variant="outline" onClick={() => navigate(-1)}>Go Back</Button>
      </Card>
    )
  }

  const runAction = async (fn: () => Promise<any>, successMsg: string) => {
    setBusy(true)
    try {
      await fn()
      toast.success(successMsg)
      await loadAll()
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Action failed')
    } finally {
      setBusy(false)
    }
  }

  const handleEvidenceUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!evidenceFile) {
      toast.error('Please select a photo or PDF file first.')
      return
    }
    const fd = new FormData()
    fd.append('file', evidenceFile)
    if (evidenceDesc) fd.append('description', evidenceDesc)
    await runAction(
      () => complaintsApi.addEvidence(complaint.id, fd).then(() => { setEvidenceFile(null); setEvidenceDesc('') }),
      'Resolution evidence uploaded'
    )
  }

  const ai = complaint.ai_classification

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to list
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-primary bg-primary/10 px-2.5 py-0.5 rounded">
              {complaint.tracking_id}
            </span>
            <StatusBadge status={complaint.status} />
            <PriorityBadge priority={complaint.priority} />
            <LanguageBadge code={complaint.language} />
            {complaint.is_overdue && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-600 text-white px-2.5 py-0.5 text-xs font-semibold">
                <AlertTriangle className="h-3 w-3" /> SLA Overdue
              </span>
            )}
          </div>
          <h2 className="text-2xl font-bold tracking-tight">{complaint.title}</h2>
          <p className="text-xs text-muted-foreground">
            Submitted {formatDateTime(complaint.created_at)}
            {complaint.ward ? ` • ${complaint.ward}` : ''}
            {complaint.zone ? ` • ${complaint.zone}` : ''}
          </p>
        </div>
      </div>

      {/* Routing correction alert banner if corrected */}
      {complaint.routing_corrected_at && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-4 flex items-start gap-3">
          <ArrowRightLeft className="h-5 w-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-amber-900 dark:text-amber-100">Routing Corrected by Administrator</p>
            <p className="text-amber-800 dark:text-amber-200 mt-0.5">
              Originally predicted: <strong>{complaint.original_predicted_department?.name || ai?.predicted_department || 'Unknown'}</strong> →
              Final assigned: <strong>{complaint.department?.name || 'Unassigned'}</strong>
            </p>
            {complaint.routing_correction_reason && (
              <p className="text-xs text-amber-800/90 dark:text-amber-300 mt-1">Reason: {complaint.routing_correction_reason}</p>
            )}
          </div>
        </div>
      )}

      {/* Officer reassignment request notice */}
      {complaint.reassignment_requested && isStaff && (
        <div className="rounded-lg border border-orange-300 bg-orange-50 dark:bg-orange-950/40 p-3.5 text-sm flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
          <div>
            <strong>Officer requested reassignment:</strong> {complaint.reassignment_reason}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Main left column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Original + Translated Description */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Complaint Description</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-1">
                  Original Citizen Submission ({ai?.language_name || complaint.language.toUpperCase()})
                </p>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{complaint.original_description}</p>
              </div>
              {complaint.language !== 'en' && complaint.translated_description && (
                <div className="rounded-lg border bg-muted/40 p-3.5">
                  <p className="text-xs font-semibold text-primary flex items-center gap-1.5 mb-1">
                    <Languages className="h-3.5 w-3.5" /> Normalized English Translation
                    {ai?.providers?.translation && (
                      <span className="font-normal text-muted-foreground">({ai.providers.translation})</span>
                    )}
                  </p>
                  <p className="text-sm leading-relaxed">{complaint.translated_description}</p>
                </div>
              )}

              {complaint.image_urls && complaint.image_urls.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">Supporting Photos</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {complaint.image_urls.map((url, idx) => (
                      <a key={idx} href={url} target="_blank" rel="noreferrer" className="block rounded-lg overflow-hidden border hover:opacity-90">
                        <img src={url} alt={`Evidence ${idx + 1}`} className="h-32 w-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* AI Intelligence Panel */}
          {ai && (
            <Card className="border-indigo-200/80 dark:border-indigo-900">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-600" /> AI Intelligence Breakdown
                  </CardTitle>
                  {ai.fallback_mode && (
                    <span className="text-[11px] rounded-full border border-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 text-amber-800 dark:text-amber-200">
                      Local NLP Fallback Mode
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-xs text-muted-foreground">Category</p>
                    <p className="font-semibold mt-0.5">{ai.category}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-xs text-muted-foreground">Assigned Department</p>
                    <p className="font-semibold mt-0.5">{complaint.department?.name || ai.department}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-xs text-muted-foreground">AI Confidence</p>
                    <p className="font-semibold mt-0.5">{Math.round((ai.confidence || 0) * 100)}%</p>
                  </div>
                </div>
                {ai.priority_explanation && (
                  <div className="rounded-lg border p-3 text-xs leading-relaxed">
                    <strong className="text-foreground">Priority Explanation ({ai.urgency}):</strong>{' '}
                    <span className="text-muted-foreground">{ai.priority_explanation}</span>
                  </div>
                )}
                {ai.keywords && ai.keywords.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted-foreground mr-1">Keywords:</span>
                    {ai.keywords.map((kw) => (
                      <span key={kw} className="rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 text-xs">
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
                {ai.providers && (
                  <p className="text-[11px] text-muted-foreground">
                    Providers — Translation: <code>{ai.providers.translation}</code> • Classifier: <code>{ai.providers.classification}</code> • Embeddings: <code>{ai.providers.embedding}</code>
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Semantic Duplicate Matches */}
          {duplicates.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Copy className="h-4 w-4 text-primary" /> Semantic Duplicate Matches ({duplicates.length})
                </CardTitle>
                <CardDescription>
                  Individual citizen records are always preserved. Officials may confirm or reject suggested grouping.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {duplicates.map((m) => (
                  <div key={m.complaint_id} className="rounded-lg border p-3.5 flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">{m.tracking_id}</span>
                        <span className="rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200 px-2 py-0.5 text-[11px] font-semibold">
                          {Math.round(m.similarity_score * 100)}% match
                        </span>
                        {m.distance_km != null && (
                          <span className="text-xs text-muted-foreground">{m.distance_km} km away</span>
                        )}
                        {m.ward && <span className="text-xs text-muted-foreground">• {m.ward}</span>}
                      </div>
                      <p className="text-sm font-medium">{m.title}</p>
                    </div>
                    {isStaff && (
                      <div className="flex gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => runAction(() => complaintsApi.confirmDuplicate(complaint.id, m.complaint_id), 'Confirmed duplicate grouping')}
                        >
                          Confirm
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => runAction(() => complaintsApi.rejectDuplicate(complaint.id, m.complaint_id), 'Rejected duplicate suggestion')}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Location Map */}
          {(complaint.latitude != null && complaint.longitude != null) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" /> Complaint Location
                </CardTitle>
                {complaint.location_address && <CardDescription>{complaint.location_address}</CardDescription>}
              </CardHeader>
              <CardContent>
                <LeafletMapViewer
                  markers={[
                    {
                      id: complaint.id,
                      lat: complaint.latitude,
                      lng: complaint.longitude,
                      title: complaint.tracking_id,
                      subtitle: complaint.location_address || complaint.ward || '',
                    },
                  ]}
                />
              </CardContent>
            </Card>
          )}

          {/* Resolution Evidence */}
          {((complaint.evidence && complaint.evidence.length > 0) || isStaff) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileImage className="h-4 w-4 text-primary" /> Resolution Evidence ({complaint.evidence?.length || 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {complaint.evidence && complaint.evidence.length > 0 ? (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {complaint.evidence.map((ev) => (
                      <div key={ev.id} className="rounded-lg border overflow-hidden">
                        {ev.file_type.startsWith('image/') ? (
                          <a href={ev.file_url} target="_blank" rel="noreferrer">
                            <img src={ev.file_url} alt={ev.description || 'Resolution evidence'} className="h-36 w-full object-cover" />
                          </a>
                        ) : (
                          <a href={ev.file_url} target="_blank" rel="noreferrer" className="flex h-24 items-center justify-center bg-muted text-sm text-primary hover:underline">
                            Open PDF Document
                          </a>
                        )}
                        <div className="p-2.5 text-xs">
                          <p className="font-medium">{ev.description || 'Resolution proof'}</p>
                          <p className="text-muted-foreground mt-0.5">{formatDateTime(ev.created_at)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No resolution evidence uploaded yet.</p>
                )}

                {isStaff && (
                  <form onSubmit={handleEvidenceUpload} className="border-t pt-4 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Upload Resolution Evidence (Image / PDF)</p>
                    <Input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)} />
                    <Input placeholder="Caption (e.g. Pothole filled and asphalt compacted)" value={evidenceDesc} onChange={(e) => setEvidenceDesc(e.target.value)} />
                    <Button type="submit" size="sm" disabled={busy || !evidenceFile}>
                      <Upload className="mr-1.5 h-3.5 w-3.5" /> Upload Evidence
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          )}

          {/* Complete Workflow Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" /> Timestamped Complaint History
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <ComplaintTimeline history={complaint.history || []} />
              {isStaff && (
                <div className="border-t pt-4 flex gap-2">
                  <Input
                    placeholder="Add progress note visible in history..."
                    value={progressNote}
                    onChange={(e) => setProgressNote(e.target.value)}
                  />
                  <Button
                    disabled={busy || !progressNote.trim()}
                    onClick={() =>
                      runAction(
                        () => complaintsApi.addNote(complaint.id, { notes: progressNote }).then(() => setProgressNote('')),
                        'Progress note added'
                      )
                    }
                  >
                    <Send className="h-4 w-4 mr-1.5" /> Add Note
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right action column */}
        <div className="lg:col-span-4 space-y-5">
          {/* Key Metadata */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground">Case Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Department</span>
                <span className="font-medium text-right">{complaint.department?.name || 'Unassigned'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Category</span>
                <span className="font-medium text-right">{complaint.category?.name || '-'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Assigned Officer</span>
                <span className="font-medium text-right">{complaint.assigned_officer?.full_name || 'Pending assignment'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">SLA Deadline</span>
                <span className={`font-medium text-right ${complaint.is_overdue ? 'text-red-600' : ''}`}>
                  {complaint.sla_deadline ? formatDateTime(complaint.sla_deadline) : '-'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Routing Confidence</span>
                <span className="font-medium">{complaint.routing_confidence != null ? `${Math.round(complaint.routing_confidence * 100)}%` : '-'}</span>
              </div>
              {isStaff && complaint.citizen && (
                <>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Citizen</span>
                    <span className="font-medium">{complaint.citizen.full_name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Contact</span>
                    <span className="text-xs text-muted-foreground">{complaint.citizen.email}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Officer / Staff Status Control */}
          {isStaff && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Update Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {isOfficer && complaint.status === 'assigned' && (
                  <Button
                    className="w-full"
                    variant="success"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () => complaintsApi.updateStatus(complaint.id, { status: 'acknowledged', notes: 'Officer accepted assignment.' }),
                        'Assignment accepted'
                      )
                    }
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" /> Accept Assignment
                  </Button>
                )}
                <div className="space-y-1.5">
                  <Label>New Status</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as ComplaintStatus)}
                  >
                    {OFFICER_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <Textarea
                  placeholder="Resolution notes or rejection reason..."
                  rows={3}
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                />
                <Button
                  className="w-full"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () => complaintsApi.updateStatus(complaint.id, { status: newStatus, notes: statusNotes || undefined }).then(() => setStatusNotes('')),
                      'Complaint status updated'
                    )
                  }
                >
                  Apply Status Update
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Officer Request Reassignment */}
          {isOfficer && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Request Reassignment</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  placeholder="Provide justification (workload, jurisdiction mismatch, specialty required)..."
                  rows={2}
                  value={reassignReqReason}
                  onChange={(e) => setReassignReqReason(e.target.value)}
                />
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={busy || reassignReqReason.trim().length < 8}
                  onClick={() =>
                    runAction(
                      () => complaintsApi.requestReassignment(complaint.id, reassignReqReason).then(() => setReassignReqReason('')),
                      'Reassignment request sent to department admin'
                    )
                  }
                >
                  Submit Request
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Admin: Assign Officer */}
          {(isDeptAdmin || isSuperAdmin) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-primary" /> Assign Officer
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={selectedOfficerId}
                  onChange={(e) => setSelectedOfficerId(e.target.value)}
                >
                  <option value="">Select officer...</option>
                  {officers.map((o) => (
                    <option key={o.id} value={o.id}>{o.full_name} ({o.email})</option>
                  ))}
                </select>
                <Input placeholder="Assignment instructions (optional)" value={assignNotes} onChange={(e) => setAssignNotes(e.target.value)} />
                <Button
                  className="w-full"
                  disabled={busy || !selectedOfficerId}
                  onClick={() =>
                    runAction(
                      () =>
                        complaint.assigned_officer_id
                          ? complaintsApi.reassign(complaint.id, { officer_id: selectedOfficerId, reason: assignNotes || 'Admin workload reassignment' })
                          : complaintsApi.assign(complaint.id, { officer_id: selectedOfficerId, notes: assignNotes || undefined }),
                      complaint.assigned_officer_id ? 'Officer reassigned' : 'Officer assigned'
                    )
                  }
                >
                  {complaint.assigned_officer_id ? 'Reassign Officer' : 'Assign Officer'}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Admin: Correct Incorrect Routing */}
          {(isDeptAdmin || isSuperAdmin) && (
            <Card className="border-amber-200 dark:border-amber-900">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ArrowRightLeft className="h-4 w-4 text-amber-600" /> Correct Department Routing
                </CardTitle>
                <CardDescription className="text-xs">
                  Preserves original AI prediction and logs an audit trail.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={correctDeptId}
                  onChange={(e) => setCorrectDeptId(e.target.value)}
                >
                  <option value="">Select target department...</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <Textarea
                  placeholder="Reason for correcting routing (min 5 chars)..."
                  rows={2}
                  value={correctReason}
                  onChange={(e) => setCorrectReason(e.target.value)}
                />
                <Button
                  variant="warning"
                  className="w-full"
                  disabled={busy || !correctDeptId || correctReason.trim().length < 5}
                  onClick={() =>
                    runAction(
                      () => routingApi.correctRouting(complaint.id, { correct_department_id: correctDeptId, reason: correctReason }).then(() => setCorrectReason('')),
                      'Department routing corrected & audited'
                    )
                  }
                >
                  Correct Routing
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Citizen Feedback */}
          {complaint.feedback && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Citizen Feedback</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-sm">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className={`h-4 w-4 ${s <= complaint.feedback!.rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} />
                  ))}
                  <span className="ml-2 font-semibold">{complaint.feedback.rating}/5</span>
                </div>
                {complaint.feedback.comments && <p className="text-muted-foreground">{complaint.feedback.comments}</p>}
              </CardContent>
            </Card>
          )}

          {isCitizen && (complaint.status === 'resolved' || complaint.status === 'citizen_feedback') && !complaint.feedback && (
            <Card className="border-emerald-200 dark:border-emerald-900">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Rate Resolution</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button key={s} type="button" onClick={() => setRating(s)} className="p-1">
                      <Star className={`h-6 w-6 ${s <= rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} />
                    </button>
                  ))}
                </div>
                <Textarea placeholder="Share your feedback on resolution quality..." rows={2} value={fbComment} onChange={(e) => setFbComment(e.target.value)} />
                <Button
                  className="w-full"
                  variant="success"
                  disabled={busy}
                  onClick={() => runAction(() => complaintsApi.submitFeedback(complaint.id, { rating, comments: fbComment }), 'Thank you for your feedback!')}
                >
                  Submit Feedback
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Citizen Reopen */}
          {isCitizen && ['resolved', 'citizen_feedback', 'rejected'].includes(complaint.status) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-orange-600" /> Reopen Complaint
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea placeholder="Why does this issue need to be reopened?" rows={2} value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} />
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={busy || reopenReason.trim().length < 5}
                  onClick={() =>
                    runAction(
                      () => complaintsApi.reopen(complaint.id, reopenReason).then(() => setReopenReason('')),
                      'Complaint reopened'
                    )
                  }
                >
                  Reopen Issue
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
