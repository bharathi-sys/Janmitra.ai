import * as React from 'react'
import { Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { departmentsApi, usersApi } from '@/lib/api'
import { LoadingScreen } from '@/components/shared/badges'
import type { Department, User, UserRole } from '@/types'

export function SuperAdminUsersPage() {
  const [users, setUsers] = React.useState<User[]>([])
  const [departments, setDepartments] = React.useState<Department[]>([])
  const [search, setSearch] = React.useState('')
  const [roleFilter, setRoleFilter] = React.useState('')
  const [loading, setLoading] = React.useState(true)
  const [showForm, setShowForm] = React.useState(false)

  const [fullName, setFullName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('Demo@123')
  const [role, setRole] = React.useState<UserRole>('officer')
  const [deptId, setDeptId] = React.useState('')

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [uRes, dRes] = await Promise.all([
        usersApi.list({ search: search || undefined, role: roleFilter || undefined, page: 1, page_size: 100 }),
        departmentsApi.list(),
      ])
      setUsers(uRes.data.data || [])
      setDepartments(dRes.data || [])
    } finally {
      setLoading(false)
    }
  }, [search, roleFilter])

  React.useEffect(() => {
    load()
  }, [load])

  const deptName = (id?: string | null) => departments.find((d) => d.id === id)?.name || '-'

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await usersApi.create({
        full_name: fullName,
        email,
        password,
        role,
        department_id: ['officer', 'department_admin'].includes(role) && deptId ? deptId : undefined,
      })
      toast.success('User account created')
      setFullName(''); setEmail(''); setShowForm(false)
      load()
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to create user')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Users & Role Management</h2>
          <p className="text-sm text-muted-foreground">Provision officers, department admins, and manage RBAC permissions.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          <Plus className="mr-1.5 h-4 w-4" /> Provision User
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader><CardTitle className="text-base">Create Staff or Citizen Account</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div><Label>Full Name</Label><Input value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
              <div><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
              <div><Label>Password</Label><Input value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
              <div>
                <Label>Role</Label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                  <option value="citizen">Citizen</option>
                  <option value="officer">Officer</option>
                  <option value="department_admin">Department Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>
              {['officer', 'department_admin'].includes(role) && (
                <div>
                  <Label>Department</Label>
                  <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={deptId} onChange={(e) => setDeptId(e.target.value)}>
                    <option value="">Select department...</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              )}
              <div className="sm:col-span-2 lg:col-span-3 flex gap-2">
                <Button type="submit">Create User</Button>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search name or email..." className="pl-9 h-9" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="h-9 rounded-md border border-input bg-background px-3 text-xs" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">All Roles</option>
            <option value="citizen">Citizen</option>
            <option value="officer">Officer</option>
            <option value="department_admin">Department Admin</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingScreen />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.full_name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{u.email}</TableCell>
                  <TableCell>
                    <select
                      className="h-8 rounded border border-input bg-background px-2 text-xs"
                      value={u.role}
                      onChange={async (e) => {
                        await usersApi.updateRole(u.id, e.target.value as UserRole, u.department_id || undefined)
                        toast.success(`Updated role for ${u.full_name}`)
                        load()
                      }}
                    >
                      <option value="citizen">Citizen</option>
                      <option value="officer">Officer</option>
                      <option value="department_admin">Department Admin</option>
                      <option value="super_admin">Super Admin</option>
                    </select>
                  </TableCell>
                  <TableCell className="text-xs">{deptName(u.department_id)}</TableCell>
                  <TableCell>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${u.is_active !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                      {u.is_active !== false ? 'Active' : 'Inactive'}
                    </span>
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
