import * as React from 'react'
import { CheckCheck, Bell, Info, CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { notificationsApi } from '@/lib/api'
import { formatDateTime } from '@/lib/utils'
import { LoadingScreen, EmptyState } from '@/components/shared/badges'
import type { Notification } from '@/types'

const ICON_MAP = {
  info: { icon: Info, cls: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50' },
  success: { icon: CheckCircle2, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50' },
  warning: { icon: AlertTriangle, cls: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50' },
  error: { icon: AlertCircle, cls: 'text-red-600 bg-red-50 dark:bg-red-950/50' },
}

export function CitizenNotificationsPage() {
  const [items, setItems] = React.useState<Notification[]>([])
  const [unread, setUnread] = React.useState(0)
  const [loading, setLoading] = React.useState(true)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await notificationsApi.list({ page: 1, page_size: 50 })
      setItems(res.data.data || [])
      setUnread(res.data.unread_count || 0)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const markAll = async () => {
    await notificationsApi.markAllRead()
    toast.success('All notifications marked read')
    load()
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Notifications</h2>
          <p className="text-sm text-muted-foreground">{unread} unread update(s)</p>
        </div>
        {unread > 0 && (
          <Button variant="outline" size="sm" onClick={markAll}>
            <CheckCheck className="mr-1.5 h-4 w-4" /> Mark all read
          </Button>
        )}
      </div>

      {loading ? (
        <LoadingScreen />
      ) : items.length === 0 ? (
        <EmptyState title="You're all caught up" description="Complaint assignment and resolution updates will appear here." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const meta = ICON_MAP[n.type] || ICON_MAP.info
            const Icon = meta.icon
            return (
              <Card
                key={n.id}
                className={`cursor-pointer transition-colors ${!n.is_read ? 'border-primary/40 bg-primary/[0.02]' : ''}`}
                onClick={async () => {
                  if (!n.is_read) {
                    await notificationsApi.markRead(n.id)
                    load()
                  }
                }}
              >
                <CardContent className="p-4 flex items-start gap-3">
                  <div className={`p-2 rounded-lg shrink-0 ${meta.cls}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{n.title}</p>
                      {!n.is_read && <Bell className="h-3.5 w-3.5 text-primary shrink-0" />}
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">{n.message}</p>
                    <p className="text-xs text-muted-foreground mt-1">{formatDateTime(n.created_at)}</p>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
