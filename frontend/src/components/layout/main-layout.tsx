import * as React from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { Sidebar } from './sidebar'
import { useAuth } from '@/contexts/AuthContext'
import { NotificationBell } from '@/components/shared/notification-bell'

const TITLE_MAP: Record<string, string> = {
  dashboard: 'Dashboard',
  submit: 'Submit Complaint',
  complaints: 'Complaints',
  track: 'Track Complaint',
  notifications: 'Notifications',
  tasks: 'My Tasks',
  overdue: 'Overdue SLA Queue',
  profile: 'Profile & Preferences',
  assign: 'Assign Officers',
  officers: 'Officer Performance',
  analytics: 'Analytics & Insights',
  categories: 'Complaint Categories',
  departments: 'Departments',
  users: 'Users & Roles',
  routing: 'Routing Rules & Corrections',
  audit: 'Audit Logs',
}

export function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = React.useState(false)
  const { user } = useAuth()
  const location = useLocation()

  if (!user) {
    return <Outlet />
  }

  const segments = location.pathname.split('/').filter(Boolean)
  const last = segments[segments.length - 1] || 'dashboard'
  const pageTitle =
    TITLE_MAP[last] ||
    (segments.includes('complaints') && last.length > 16 ? 'Complaint Details' : 'JanMitra AI')

  return (
    <div className="min-h-screen bg-transparent">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="transition-all duration-200 lg:pl-64">
        <header className="sticky top-0 z-20 h-16 bg-white/50 dark:bg-slate-900/45 backdrop-blur-xl border-b border-white/60 dark:border-white/10 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
          <div className="flex h-full items-center justify-between px-4 lg:px-6 gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                className="lg:hidden p-2 rounded-md text-muted-foreground hover:bg-accent"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-semibold truncate">{pageTitle}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="hidden md:inline-flex items-center rounded-full border bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-200">
                Demo Data
              </span>
              <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-muted text-xs font-medium text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="capitalize">{user.role.replace(/_/g, ' ')}</span>
              </div>
              <NotificationBell />
            </div>
          </div>
        </header>
        <main className="p-4 lg:p-6 max-w-[1440px] mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
