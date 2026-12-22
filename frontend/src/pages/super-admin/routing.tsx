import * as React from 'react'
import { Link } from 'react-router-dom'
import { Plus, Trash2, GitBranch, ArrowRightLeft } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { categoriesApi, complaintsApi, departmentsApi, routingApi } from '@/lib/api'
import { formatDateTime } from '@/lib/utils'
import { LoadingScreen, StatsCard } from '@/components/shared/badges'
import type { Complaint, ComplaintCategory, Department, RoutingRule, RoutingStats } from '@/types'

export function SuperAdminRoutingPage() {
  const [rules, setRules] = React.useState<RoutingRule[]>([])
  const [stats, setStats] = React.useState<RoutingStats | null>(null)
  const [corrected, setCorrected] = React.useState<Complaint[]>([])
  const [categories, setCategories] = React.useState<ComplaintCategory[]>([])
  const [departments, setDepartments] = React.useState<Department[]>([])
  const [loading, setLoading] = React.useState(true)
  const [showForm, setShowForm] = React.useState(false)

  const [catId, setCatId] = React.useState('')
  const [deptId, setDeptId] = React.useState('')
  const [priority, setPriority] = React.useState(10)
  const [condKeywords, setCondKeywords] = React.useState('')

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [rRes, sRes, corrRes, cRes, dRes] = await Promise.all([
        routingApi.listRules(),
        routingApi.getRoutingStats(),
        complaintsApi.list({ routing_corrected: true, page: 1, page_size: 20 }),
        categoriesApi.list(),
        departmentsApi.list(),
      ])
      setRules(rRes.data || [])
      setStats(sRes.data)
      setCorrected(corrRes.data.data || [])
      setCategories(cRes.data || [])
      setDepartments(dRes.data || [])
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const kws = condKeywords.split(',').map((k) => k.trim()).filter(Boolean)
      await routingApi.createRule({
        category_id: catId,
        department_id: deptId,
        priority: Number(priority),
        conditions: kws.length ? { keywords: kws } : null,
      })
      toast.success('Routing rule added')
      setCatId(''); setDeptId(''); setCondKeywords(''); setShowForm(false)
      load()
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to create rule')
    }
  }

  if (loading) return <LoadingScreen />

  const accuracy = stats ? (100 - (stats.correction_rate || 0)).toFixed(1) : '100.0'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <GitBranch className="h-6 w-6 text-primary" /> Routing Rules & Corrections
          </h2>
          <p className="text-sm text-muted-foreground">Configure priority rules that map classified grievances to municipal departments.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          <Plus className="mr-1.5 h-4 w-4" /> Add Rule
        </Button>
      </div>

      {stats && (
        <div className="grid sm:grid-cols-3 gap-4">
          <StatsCard title="Total Routed" value={stats.total_routed} icon={GitBranch} tone="blue" />
          <StatsCard title="Corrected Routings" value={stats.corrected_routings} icon={ArrowRightLeft} tone="amber" />
          <StatsCard title="AI Routing Accuracy" value={`${accuracy}%`} icon={GitBranch} tone="green" />
        </div>
      )}

      {showForm && (
        <Card>
          <CardHeader><CardTitle className="text-base">New Routing Rule</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <Label>Category</Label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={catId} onChange={(e) => setCatId(e.target.value)} required>
                  <option value="">Select category...</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <Label>Target Department</Label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={deptId} onChange={(e) => setDeptId(e.target.value)} required>
                  <option value="">Select department...</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div><Label>Rule Priority (Higher wins)</Label><Input type="number" value={priority} onChange={(e) => setPriority(Number(e.target.value))} /></div>
              <div><Label>Optional Keywords</Label><Input placeholder="sewage, manhole" value={condKeywords} onChange={(e) => setCondKeywords(e.target.value)} /></div>
              <div className="sm:col-span-2 lg:col-span-4 flex gap-2">
                <Button type="submit">Save Rule</Button>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active Routing Rules</CardTitle>
          <CardDescription>Evaluated in descending priority order during complaint intake.</CardDescription>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Priority</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Target Department</TableHead>
              <TableHead>Conditions</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-mono font-semibold">{r.priority}</TableCell>
                <TableCell className="font-medium">{r.category_name || r.category_id}</TableCell>
                <TableCell>{r.department_name || r.department_id}</TableCell>
                <TableCell className="text-xs font-mono text-muted-foreground">
                  {r.conditions ? JSON.stringify(r.conditions) : 'Default for category'}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={async () => {
                      await routingApi.deleteRule(r.id)
                      toast.success('Rule deleted')
                      load()
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Routing Correction History</CardTitle>
          <CardDescription>Auditable record of incorrect AI predictions corrected by administrators.</CardDescription>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tracking ID</TableHead>
              <TableHead>Original AI Prediction</TableHead>
              <TableHead>Final Department</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Corrected At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {corrected.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">No corrections logged yet.</TableCell></TableRow>
            ) : (
              corrected.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link to={`/admin/super/complaints/${c.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                      {c.tracking_id}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{c.original_predicted_department?.name || c.ai_classification?.predicted_department || '-'}</TableCell>
                  <TableCell className="text-xs font-semibold">{c.department?.name || '-'}</TableCell>
                  <TableCell className="text-xs max-w-[300px]">{c.routing_correction_reason || '-'}</TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{c.routing_corrected_at ? formatDateTime(c.routing_corrected_at) : '-'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}
