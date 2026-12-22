import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  FileText,
  History,
  MapPin,
  Bell,
  Settings,
  Users,
  Building2,
  BarChart3,
  Shield,
  LogOut,
  X,
  ClipboardList,
  AlertTriangle,
  CheckCircle,
  ChevronDown,
  GitBranch,
  Landmark,
  UserCheck,
  Tags,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import { useAuth, getRedirectPath } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

const navigation = {
  citizen: [
    { title: 'Dashboard', href: '/citizen/dashboard', icon: LayoutDashboard },
    { title: 'Submit Complaint', href: '/citizen/submit', icon: FileText },
    { title: 'My Complaints', href: '/citizen/complaints', icon: History },
    { title: 'Track Complaint', href: '/citizen/track', icon: MapPin },
    { title: 'Notifications', href: '/citizen/notifications', icon: Bell },
  ],
  officer: [
    { title: 'Dashboard', href: '/officer/dashboard', icon: LayoutDashboard },
    { title: 'Assigned Complaints', href: '/officer/complaints', icon: ClipboardList },
    { title: 'My Tasks', href: '/officer/tasks', icon: CheckCircle },
    { title: 'Overdue SLA', href: '/officer/overdue', icon: AlertTriangle },
    { title: 'Profile', href: '/officer/profile', icon: Settings },
  ],
  department_admin: [
    { title: 'Dashboard', href: '/admin/department/dashboard', icon: LayoutDashboard },
    { title: 'Dept Complaints', href: '/admin/department/complaints', icon: Building2 },
    { title: 'Assign Officers', href: '/admin/department/assign', icon: UserCheck },
    { title: 'Officer Performance', href: '/admin/department/officers', icon: Users },
    { title: 'Analytics', href: '/admin/department/analytics', icon: BarChart3 },
    { title: 'Categories', href: '/admin/department/categories', icon: Tags },
  ],
  super_admin: [
    { title: 'Global Dashboard', href: '/admin/super/dashboard', icon: LayoutDashboard },
    { title: 'All Complaints', href: '/admin/super/complaints', icon: FileText },
    { title: 'Departments', href: '/admin/super/departments', icon: Building2 },
    { title: 'Users & Roles', href: '/admin/super/users', icon: Users },
    { title: 'Categories', href: '/admin/super/categories', icon: Tags },
    { title: 'Routing Rules', href: '/admin/super/routing', icon: GitBranch },
    { title: 'Analytics', href: '/admin/super/analytics', icon: BarChart3 },
    { title: 'Audit Logs', href: '/admin/super/audit', icon: Shield },
  ],
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const role = user?.role || 'citizen'
  const navItems = navigation[role as keyof typeof navigation] || navigation.citizen

  return (
    <>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-64 transform bg-white/60 dark:bg-slate-900/55 backdrop-blur-xl border-r border-white/60 dark:border-white/10 shadow-[4px_0_24px_rgba(15,23,42,0.04)] dark:shadow-[4px_0_24px_rgba(0,0,0,0.35)] transition-transform duration-200 ease-in-out lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex flex-col h-full">
          <div className="flex h-16 items-center justify-between px-4 border-b">
            <NavLink to={getRedirectPath(role)} className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center shadow-sm">
                <Landmark className="h-5 w-5 text-primary-foreground" />
              </div>
              <div className="leading-tight">
                <span className="font-bold text-base tracking-tight block">JanMitra AI</span>
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Civic Grievance Platform</span>
              </div>
            </NavLink>
            <Button variant="ghost" size="icon" onClick={onClose} className="lg:hidden">
              <X className="h-5 w-5" />
            </Button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.title}
                to={item.href}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  )
                }
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.title}
              </NavLink>
            ))}
          </nav>

          <Separator className="mx-3" />

          <div className="p-3">
            <Collapsible className="w-full">
              <CollapsibleTrigger className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground">
                <Settings className="h-4 w-4 shrink-0" />
                Appearance
                <ChevronDown className="ml-auto h-4 w-4" />
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-1 mt-2">
                <div className="flex items-center gap-2 px-3 py-1.5 text-xs">
                  <span className="text-muted-foreground">Theme</span>
                  <div className="ml-auto flex items-center gap-1">
                    {(['light', 'dark', 'system'] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setTheme(t)}
                        className={cn(
                          'px-2 py-1 rounded text-xs transition-colors',
                          theme === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'
                        )}
                      >
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </div>

          <div className="mt-auto p-3 border-t">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-accent transition-colors">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={user?.avatar_url || ''} alt={user?.full_name || ''} />
                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                      {user?.full_name?.charAt(0).toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 text-left min-w-0">
                    <p className="truncate font-medium text-xs">{user?.full_name}</p>
                    <p className="truncate text-[11px] text-muted-foreground capitalize">{user?.role?.replace(/_/g, ' ')}</p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium">{user?.full_name}</p>
                    <p className="text-xs text-muted-foreground">{user?.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => logout()} className="text-red-600 focus:text-red-600 cursor-pointer">
                  <LogOut className="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </aside>

      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={onClose}
        />
      )}
    </>
  )
}
