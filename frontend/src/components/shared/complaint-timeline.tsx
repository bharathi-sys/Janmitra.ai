import {
  CheckCircle2,
  Clock,
  Sparkles,
  UserCheck,
  AlertTriangle,
  MessageSquare,
  RotateCcw,
  ArrowRightLeft,
  Upload,
} from 'lucide-react'
import { formatDateTime } from '@/lib/utils'
import type { ComplaintHistory } from '@/types'

function getActionMeta(action: string) {
  const a = action.toLowerCase()
  if (a.includes('submitted')) return { icon: Clock, color: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' }
  if (a.includes('ai_processed') || a.includes('classified')) return { icon: Sparkles, color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' }
  if (a.includes('routing_corrected') || a.includes('reassign')) return { icon: ArrowRightLeft, color: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' }
  if (a.includes('assigned') || a.includes('acknowledged')) return { icon: UserCheck, color: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300' }
  if (a.includes('resolved')) return { icon: CheckCircle2, color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' }
  if (a.includes('reopened')) return { icon: RotateCcw, color: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300' }
  if (a.includes('rejected') || a.includes('duplicate')) return { icon: AlertTriangle, color: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300' }
  if (a.includes('evidence')) return { icon: Upload, color: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300' }
  return { icon: MessageSquare, color: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' }
}

export function ComplaintTimeline({ history }: { history: ComplaintHistory[] }) {
  if (!history || history.length === 0) {
    return <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
  }

  return (
    <ol className="relative border-l border-border ml-3 space-y-5">
      {history.map((item) => {
        const meta = getActionMeta(item.action)
        const Icon = meta.icon
        const label = item.action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
        return (
          <li key={item.id} className="ml-6">
            <span
              className={`absolute -left-3.5 flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-background ${meta.color}`}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">{label}</p>
              <time className="text-xs text-muted-foreground">{formatDateTime(item.created_at)}</time>
            </div>
            {item.notes && <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{item.notes}</p>}
            {item.changed_by_user && (
              <p className="mt-1 text-xs text-muted-foreground">
                By {item.changed_by_user.full_name}
                {item.changed_by_user.role ? ` (${item.changed_by_user.role.replace(/_/g, ' ')})` : ''}
              </p>
            )}
          </li>
        )
      })}
    </ol>
  )
}
