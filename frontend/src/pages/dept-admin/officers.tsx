import * as React from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { departmentsApi } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { LoadingScreen, EmptyState } from '@/components/shared/badges'
import type { User } from '@/types'

export function DepartmentOfficersPage() {
  const { user } = useAuth()
  const [officers, setOfficers] = React.useState<User[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    if (!user?.department_id) {
      setLoading(false)
      return
    }
    departmentsApi
      .getOfficers(user.department_id)
      .then((res) => setOfficers(res.data || []))
      .finally(() => setLoading(false))
  }, [user?.department_id])

  if (loading) return <LoadingScreen />
  if (officers.length === 0) {
    return <EmptyState title="No officers found" description="No active officers are currently linked to your department." />
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Officer Performance & Workload</h2>
        <p className="text-sm text-muted-foreground">Live resolution metrics computed from assigned complaints.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active vs Resolved Workload</CardTitle>
          <CardDescription>Comparison across field officers in your department</CardDescription>
        </CardHeader>
        <CardContent className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={officers}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
              <XAxis dataKey="full_name" fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} />
              <Tooltip />
              <Bar dataKey="active_count" name="Active" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="resolved_count" name="Resolved" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="overdue_count" name="Overdue" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Officer</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Assigned</TableHead>
              <TableHead>Active</TableHead>
              <TableHead>Resolved</TableHead>
              <TableHead>Overdue</TableHead>
              <TableHead>Avg Resolution</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {officers.map((o) => (
              <TableRow key={o.id}>
                <TableCell className="font-medium">{o.full_name}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{o.email}</TableCell>
                <TableCell>{o.assigned_count ?? 0}</TableCell>
                <TableCell>{o.active_count ?? 0}</TableCell>
                <TableCell className="text-emerald-700 font-semibold">{o.resolved_count ?? 0}</TableCell>
                <TableCell className={(o.overdue_count ?? 0) > 0 ? 'text-red-600 font-semibold' : ''}>{o.overdue_count ?? 0}</TableCell>
                <TableCell>{o.avg_resolution_hours ?? 0} hrs</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}
