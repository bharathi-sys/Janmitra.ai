import * as React from 'react'
import { Shield, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { analyticsApi } from '@/lib/api'
import { formatDateTime } from '@/lib/utils'
import { LoadingScreen } from '@/components/shared/badges'
import type { AuditLog } from '@/types'

export function SuperAdminAuditPage() {
  const [logs, setLogs] = React.useState<AuditLog[]>([])
  const [action, setAction] = React.useState('')
  const [loading, setLoading] = React.useState(true)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await analyticsApi.getAuditLogs({ action: action || undefined, page: 1, page_size: 100 })
      setLogs(res.data.data || [])
    } finally {
      setLoading(false)
    }
  }, [action])

  React.useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Shield className="h-6 w-6 text-primary" /> System Audit Logs
        </h2>
        <p className="text-sm text-muted-foreground">Immutable record of authentication events, routing corrections, status updates, and role changes.</p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Filter by action (e.g. routing_corrected)..." className="pl-9 h-9" value={action} onChange={(e) => setAction(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingScreen />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(l.created_at)}</TableCell>
                  <TableCell className="text-xs">
                    {l.user ? (
                      <>
                        <p className="font-medium">{l.user.full_name}</p>
                        <p className="text-muted-foreground capitalize">{l.user.role.replace(/_/g, ' ')}</p>
                      </>
                    ) : (
                      <span className="text-muted-foreground">System</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs rounded bg-muted px-2 py-0.5">{l.action}</span>
                  </TableCell>
                  <TableCell className="text-xs font-mono">{l.resource_type}:{l.resource_id.slice(0, 12)}</TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground max-w-[320px] truncate">
                    {l.new_values ? JSON.stringify(l.new_values) : '-'}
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
