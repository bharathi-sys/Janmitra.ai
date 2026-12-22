import * as React from 'react'
import { Plus, Tags } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { categoriesApi, departmentsApi } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { LoadingScreen } from '@/components/shared/badges'
import type { ComplaintCategory, Department } from '@/types'

export function CategoriesPage({ deptScoped = false }: { deptScoped?: boolean }) {
  const { user } = useAuth()
  const [categories, setCategories] = React.useState<ComplaintCategory[]>([])
  const [departments, setDepartments] = React.useState<Department[]>([])
  const [loading, setLoading] = React.useState(true)
  const [showForm, setShowForm] = React.useState(false)

  const [name, setName] = React.useState('')
  const [code, setCode] = React.useState('')
  const [deptId, setDeptId] = React.useState(user?.department_id || '')
  const [keywords, setKeywords] = React.useState('')
  const [slaHours, setSlaHours] = React.useState(48)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [cRes, dRes] = await Promise.all([
        categoriesApi.list(deptScoped && user?.department_id ? { department_id: user.department_id } : undefined),
        departmentsApi.list(),
      ])
      setCategories(cRes.data || [])
      setDepartments(dRes.data || [])
    } finally {
      setLoading(false)
    }
  }, [deptScoped, user?.department_id])

  React.useEffect(() => {
    load()
  }, [load])

  const deptName = (id: string) => departments.find((d) => d.id === id)?.name || '-'

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await categoriesApi.create({
        name,
        code: code.toUpperCase(),
        department_id: deptScoped && user?.department_id ? user.department_id : deptId,
        keywords: keywords.split(',').map((k) => k.trim()).filter(Boolean),
        sla_hours: Number(slaHours) || 48,
      })
      toast.success('Category created')
      setName(''); setCode(''); setKeywords(''); setShowForm(false)
      load()
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to create category')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Tags className="h-6 w-6 text-primary" /> Complaint Categories & SLA
          </h2>
          <p className="text-sm text-muted-foreground">Configure AI classification keywords and target SLA turnaround hours.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          <Plus className="mr-1.5 h-4 w-4" /> Add Category
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader><CardTitle className="text-base">New Complaint Category</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid sm:grid-cols-2 gap-4">
              <div><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
              <div><Label>Code</Label><Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="PARK_MAINT" required /></div>
              {!deptScoped && (
                <div>
                  <Label>Department</Label>
                  <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={deptId} onChange={(e) => setDeptId(e.target.value)} required>
                    <option value="">Select department...</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              )}
              <div><Label>SLA Hours</Label><Input type="number" min={1} value={slaHours} onChange={(e) => setSlaHours(Number(e.target.value))} required /></div>
              <div className="sm:col-span-2"><Label>Keywords (comma separated)</Label><Input value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="water, leak, pipe, shortage" /></div>
              <div className="sm:col-span-2 flex gap-2">
                <Button type="submit">Create Category</Button>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <LoadingScreen />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>SLA</TableHead>
                <TableHead>Keywords</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-xs">{c.code}</TableCell>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="text-xs">{deptName(c.department_id)}</TableCell>
                  <TableCell className="text-xs font-semibold">{c.sla_hours}h</TableCell>
                  <TableCell className="max-w-[300px]">
                    <div className="flex flex-wrap gap-1">
                      {(c.keywords || []).slice(0, 6).map((kw) => (
                        <span key={kw} className="rounded bg-muted px-1.5 py-0.5 text-[11px]">{kw}</span>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}
