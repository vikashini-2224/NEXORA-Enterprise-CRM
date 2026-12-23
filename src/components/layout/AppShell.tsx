import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Command,
  FileText,
  Kanban,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Receipt,
  Search,
  Settings,
  Sun,
  Target,
  Users,
  Zap,
} from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { ROLE_LABELS } from '@/types/database'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'Leads', to: '/leads', icon: Target },
  { label: 'Customers', to: '/customers', icon: Building2 },
  { label: 'Deals', to: '/deals', icon: Kanban },
  { label: 'Tasks', to: '/tasks', icon: CheckSquare },
  { label: 'Calendar', to: '/calendar', icon: Calendar },
  { label: 'Inbox', to: '/chat', icon: MessageSquare, badge: '3' },
  { label: 'Helpdesk', to: '/helpdesk', icon: LifeBuoy, badge: '2' },
  { label: 'Invoices', to: '/invoices', icon: Receipt },
  { label: 'Documents', to: '/documents', icon: FileText },
  { label: 'Reports', to: '/reports', icon: BarChart3 },
  { label: 'Workflows', to: '/workflows', icon: Zap },
  { label: 'Team & Roles', to: '/settings/team', icon: Users },
  { label: 'Settings', to: '/settings/organization', icon: Settings },
]

export function AppShell() {
  const { activeOrg, activeRole, memberships, setActiveOrgId, profile, signOut } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(() =>
    document.documentElement.classList.contains('dark')
  )
  const [cmdOpen, setCmdOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((prev) => !prev)
      } else if (e.key === 'Escape') {
        setCmdOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const toggleTheme = () => {
    const next = !darkMode
    setDarkMode(next)
    document.documentElement.classList.toggle('dark', next)
  }

  const filteredNav = NAV_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(cmdQuery.toLowerCase())
  )

  const initials = (profile?.full_name || profile?.email || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Dark Navy Enterprise Sidebar (matching PDF) */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col bg-[#0f172a] text-slate-300 transition-all duration-200 md:static md:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        <div className="flex h-16 items-center justify-between px-4">
          {!collapsed && (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 font-bold text-white shadow-md">
                N
              </div>
              <div className="leading-tight">
                <span className="block text-sm font-bold tracking-wide text-white">NEXORA</span>
                <span className="block text-[10px] font-medium tracking-widest text-slate-400">
                  CRM
                </span>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Org Switcher */}
        {!collapsed && activeOrg && (
          <div className="px-3 pb-3">
            <select
              value={activeOrg.id}
              onChange={(e) => setActiveOrgId(e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {memberships.map((m) => (
                <option key={m.org_id} value={m.org_id}>
                  {m.organization?.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center justify-between rounded-lg px-3 py-1.5 text-sm font-medium transition-all',
                  isActive
                    ? 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/20'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>{item.label}</span>}
                </span>
                {!collapsed && item.badge && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        {/* Bottom Workspace Card */}
        {!collapsed && (
          <div className="m-3 rounded-xl border border-slate-700/70 bg-slate-800/60 p-3">
            <p className="text-xs font-semibold text-white">Enterprise Plan</p>
            <p className="mt-0.5 text-[11px] text-slate-400">RLS Multi-Tenant Active</p>
            <button
              type="button"
              onClick={signOut}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-700/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-16 items-center justify-between gap-3 border-b bg-card px-4 sm:px-6">
          <div className="flex flex-1 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex w-full max-w-md items-center justify-between rounded-lg border bg-muted/40 px-3.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted/70"
            >
            <span className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              <span>Search anything... (Ctrl + K)</span>
            </span>
            <kbd className="hidden items-center gap-0.5 rounded border bg-background px-1.5 py-0.5 text-[10px] font-medium sm:inline-flex">
              <Command className="h-2.5 w-2.5" />K
            </kbd>
          </button>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <button
              type="button"
              className="relative rounded-full p-2 text-muted-foreground hover:bg-accent"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500" />
            </button>

            <div className="flex items-center gap-2.5 border-l pl-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-semibold text-white">
                {initials}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold leading-none">
                  {profile?.full_name || profile?.email}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {activeRole ? ROLE_LABELS[activeRole] : 'Member'}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-muted/20 p-6">
          <Outlet />
        </main>
      </div>

      {/* Ctrl+K Command Modal */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-24"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border bg-card p-3 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              autoFocus
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder="Search modules or commands..."
              className="w-full border-b bg-transparent px-2 py-2 text-sm outline-none"
            />
            <div className="mt-2 max-h-72 space-y-1 overflow-y-auto">
              {filteredNav.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => {
                      navigate(item.to)
                      setCmdOpen(false)
                      setCmdQuery('')
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-accent"
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
