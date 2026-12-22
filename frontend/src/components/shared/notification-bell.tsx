import * as React from 'react'
import { Bell, Check } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { notificationsApi } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { formatDateTime } from '@/lib/utils'
import type { Notification } from '@/types'

export function NotificationBell() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [items, setItems] = React.useState<Notification[]>([])
  const [unread, setUnread] = React.useState(0)

  const load = React.useCallback(async () => {
    if (!user) return
    try {
      const res = await notificationsApi.list({ page: 1, page_size: 8 })
      setItems(res.data.data || [])
      setUnread(res.data.unread_count || 0)
    } catch {
      // silent
    }
  }, [user])

  React.useEffect(() => {
    load()
    const timer = setInterval(load, 25000)
    return () => clearInterval(timer)
  }, [load])

  const markAll = async () => {
    try {
      await notificationsApi.markAllRead()
      load()
    } catch {
      // ignore
    }
  }

  return (
    <DropdownMenu onOpenChange={(open) => open && load()}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Notifications</span>
          {unread > 0 && (
            <button onClick={markAll} className="text-xs font-normal text-primary hover:underline flex items-center gap-1">
              <Check className="h-3 w-3" /> Mark all read
            </button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">No notifications yet.</div>
        ) : (
          items.map((n) => (
            <DropdownMenuItem
              key={n.id}
              className="flex flex-col items-start gap-1 py-2.5 cursor-pointer"
              onClick={async () => {
                if (!n.is_read) {
                  await notificationsApi.markRead(n.id).catch(() => {})
                  load()
                }
                if (user?.role === 'citizen') navigate('/citizen/notifications')
              }}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className={`text-xs font-semibold truncate ${n.is_read ? 'text-muted-foreground' : 'text-foreground'}`}>
                  {n.title}
                </span>
                {!n.is_read && <span className="h-2 w-2 rounded-full bg-primary shrink-0" />}
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">{n.message}</p>
              <span className="text-[10px] text-muted-foreground">{formatDateTime(n.created_at)}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
