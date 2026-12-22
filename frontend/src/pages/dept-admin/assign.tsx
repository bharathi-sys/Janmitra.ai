import * as React from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { UserCheck, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { complaintsApi, departmentsApi } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { PriorityBadge, StatusBadge, LoadingScreen, EmptyState } from '@/components/shared/badges'
import type { Complaint, User } from '@/types'

export function DepartmentAssignPage() {
  const { user } = useAuth()
  const [complaints, setComplaints] = React.useState<Complaint[]>([])
  const [officers, setOfficers] = React.useState<User[]>([])
  const [choices, setChoices] = React.useState<Record<string, string>>({})
  const [loading, setLoading] = React.useState(true)
  const [busyId, setBusyId] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [cRes, oRes] = await Promise.all([
        complaintsApi.list({ page: 1, page_size: 100 }),
        user?.department_id ? departmentsApi.getOfficers(user.department_id) : Promise.resolve({ data: [] as User[] }),
      ])
      setComplaints((cRes.data.data || []).filter((c) => !['resolved', 'citizen_feedback', 'rejected'].includes(c.status)))
      setOfficers(oRes.data || [])
    } finally {
      setLoading(false)
    }
  }, [user?.department_id])

  React.useEffect(() => {
    load()
  }, [load])

  const handleAssign = async (c: Complaint) => {
    const officerId = choices[c.id]
    if (!officerId) {
      toast.error('Select an officer first.')
      return
    }
    setBusyId(c.id)
    try {
      if (c.assigned_officer_id) {
        await complaintsApi.reassign(c.id, { officer_id: officerId, reason: 'Department workload balancing' })
      } else {
        await complaintsApi.assign(c.id, { officer_id: officerId })
      }
      toast.success(`Updated officer assignment for ${c.tracking_id}`)
      load()
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Assignment failed')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <LoadingScreen />

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Assign & Reassign Officers</h2>
        <p className="text-sm text-muted-foreground">Balance active complaint workload and address officer reassignment requests.</p>
      </div>

      {complaints.length === 0 ? (
        <EmptyState title="No open complaints" description="All department complaints are closed." />
      ) : (
        <div className="grid gap-3">
          {complaints.map((c) => (
            <Card key={c.id} className={c.reassignment_requested ? 'border-orange-300' : ''}>
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/admin/department/complaints/${c.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                      {c.tracking_id}
                    </Link>
                    <PriorityBadge priority={c.priority} />
                    <StatusBadge status={c.status} />
                    {c.reassignment_requested && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 text-orange-800 px-2 py-0.5 text-[11px] font-semibold">
                        <AlertTriangle className="h-3 w-3" /> Reassign Requested
                      </span>
                    )}
                  </div>
                  <p className="font-medium text-sm">{c.title}</p>
                  <p className="text-xs text-muted-foreground">
                    Current: <strong>{c.assigned_officer?.full_name || 'Unassigned'}</strong> • {c.ward || 'General'}
                    {c.reassignment_reason && <span className="block text-orange-700 mt-0.5">Reason: {c.reassignment_reason}</span>}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    value={choices[c.id] || ''}
                    onChange={(e) => setChoices((prev) => ({ ...prev, [c.id]: e.target.value }))}
                  >
                    <option value="">Choose officer...</option>
                    {officers.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.full_name} ({o.active_count ?? 0} active)
                      </option>
                    ))}
                  </select>
                  <Button size="sm" loading={busyId === c.id} onClick={() => handleAssign(c)}>
                    <UserCheck className="mr-1 h-3.5 w-3.5" /> Assign
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {officers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Department Officer Workload</CardTitle>
            <CardDescription>Live active and overdue assignments per officer</CardDescription>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {officers.map((o) => (
              <div key={o.id} className="rounded-lg border p-3 text-sm space-y-1">
                <p className="font-semibold">{o.full_name}</p>
                <p className="text-xs text-muted-foreground">{o.email}</p>
                <div className="flex flex-wrap gap-3 pt-1 text-xs">
                  <span>Active: <strong>{o.active_count ?? 0}</strong></span>
                  <span>Resolved: <strong className="text-emerald-700">{o.resolved_count ?? 0}</strong></span>
                  <span>Overdue: <strong className="text-red-600">{o.overdue_count ?? 0}</strong></span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
