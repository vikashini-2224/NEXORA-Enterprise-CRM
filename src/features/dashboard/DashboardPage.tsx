import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckSquare,
  DollarSign,
  Kanban,
  Target,
} from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { DEAL_STAGES } from '@/types/database'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const REVENUE_TREND = [
  { week: 'Week 1', thisMonth: 120000, lastMonth: 45000 },
  { week: 'Week 2', thisMonth: 210000, lastMonth: 95000 },
  { week: 'Week 3', thisMonth: 330000, lastMonth: 185000 },
  { week: 'Week 4', thisMonth: 420000, lastMonth: 240000 },
]

const STAGE_COLORS = ['#6366f1', '#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444']

export function DashboardPage() {
  const { activeOrg, profile } = useAuth()
  const [period, setPeriod] = useState('This Month')

  const { data } = useQuery({
    queryKey: ['dashboard-overview', activeOrg?.id, period],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const orgId = activeOrg!.id
      const [leadsRes, custRes, dealsRes, tasksRes, meetingsRes] = await Promise.all([
        supabase.from('leads').select('id', { count: 'exact', head: true }).eq('org_id', orgId).is('deleted_at', null),
        supabase.from('customers').select('id', { count: 'exact', head: true }).eq('org_id', orgId).is('deleted_at', null),
        supabase.from('deals').select('value, stage').eq('org_id', orgId).is('deleted_at', null),
        supabase.from('tasks').select('id, title, due_date, status').eq('org_id', orgId).is('deleted_at', null).limit(4),
        supabase.from('meetings').select('id, title, start_time').eq('org_id', orgId).is('deleted_at', null).limit(3),
      ])

      const deals = dealsRes.data ?? []
      const wonRevenue = deals.filter((d) => d.stage === 'won').reduce((s, d) => s + Number(d.value), 0)
      const pipelineValue = deals.filter((d) => d.stage !== 'lost').reduce((s, d) => s + Number(d.value), 0)

      const stageData = DEAL_STAGES.slice(0, 5).map((s) => ({
        name: s.label,
        value: Math.max(1, deals.filter((d) => d.stage === s.id).length),
      }))

      return {
        leadsCount: leadsRes.count ?? 0,
        customersCount: custRes.count ?? 0,
        activeDealsCount: deals.filter((d) => d.stage !== 'lost').length,
        wonRevenue,
        pipelineValue,
        stageData,
        tasks: tasksRes.data ?? [],
        meetings: meetingsRes.data ?? [],
      }
    },
  })

  const firstName = (profile?.full_name || profile?.email || 'there').split(' ')[0]

  return (
    <div className="space-y-6">
      {/* Greeting Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Good Morning, {firstName}!</h1>
          <p className="text-sm text-muted-foreground">
            Here&apos;s what&apos;s happening with {activeOrg?.name} today.
          </p>
        </div>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="h-9 rounded-lg border bg-card px-3 text-sm font-medium shadow-sm"
        >
          <option>Today</option>
          <option>This Week</option>
          <option>This Month</option>
          <option>This Year</option>
        </select>
      </div>

      {/* 4 Colorful KPI Cards (matching PDF) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-xl border-none shadow-sm">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600">
              <DollarSign className="h-6 w-6" />
            </div>
            <div>
              <p className="text-2xl font-bold">${(data?.wonRevenue ?? 0).toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Total Revenue</p>
              <p className="mt-1 flex items-center gap-0.5 text-xs font-medium text-emerald-600">
                <ArrowUpRight className="h-3 w-3" /> 12.5%
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-none shadow-sm">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-2xl font-bold">{data?.customersCount ?? 0}</p>
              <p className="text-xs text-muted-foreground">Total Customers</p>
              <p className="mt-1 flex items-center gap-0.5 text-xs font-medium text-emerald-600">
                <ArrowUpRight className="h-3 w-3" /> 8.2%
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-none shadow-sm">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600">
              <Target className="h-6 w-6" />
            </div>
            <div>
              <p className="text-2xl font-bold">{data?.leadsCount ?? 0}</p>
              <p className="text-xs text-muted-foreground">Total Leads</p>
              <p className="mt-1 flex items-center gap-0.5 text-xs font-medium text-emerald-600">
                <ArrowUpRight className="h-3 w-3" /> 15.1%
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-none shadow-sm">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
              <Kanban className="h-6 w-6" />
            </div>
            <div>
              <p className="text-2xl font-bold">{data?.activeDealsCount ?? 0}</p>
              <p className="text-xs text-muted-foreground">Active Deals</p>
              <p className="mt-1 flex items-center gap-0.5 text-xs font-medium text-emerald-600">
                <ArrowUpRight className="h-3 w-3" /> 10.3%
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Overview + Sales Pipeline Donut */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="rounded-xl border-none shadow-sm lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-semibold">Revenue Overview</CardTitle>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-indigo-500" /> This Month
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-violet-300" /> Last Month
              </span>
            </div>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={REVENUE_TREND}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
                <XAxis dataKey="week" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="thisMonth"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  fill="#6366f1"
                  fillOpacity={0.15}
                />
                <Area
                  type="monotone"
                  dataKey="lastMonth"
                  stroke="#c4b5fd"
                  strokeWidth={2}
                  fill="#c4b5fd"
                  fillOpacity={0.1}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-none shadow-sm lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Sales Pipeline</CardTitle>
          </CardHeader>
          <CardContent className="flex h-64 items-center justify-between gap-4">
            <div className="relative h-48 w-48 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data?.stageData ?? []}
                    dataKey="value"
                    innerRadius={52}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {(data?.stageData ?? []).map((_, idx) => (
                      <Cell key={idx} fill={STAGE_COLORS[idx % STAGE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-base font-bold">
                  ${(data?.pipelineValue ?? 0).toLocaleString()}
                </span>
                <span className="text-[10px] text-muted-foreground">Pipeline Value</span>
              </div>
            </div>
            <div className="flex-1 space-y-2 text-xs">
              {DEAL_STAGES.slice(0, 5).map((s, idx) => (
                <div key={s.id} className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: STAGE_COLORS[idx] }}
                    />
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom 3-Column Row: Meetings, Tasks, Activities */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="rounded-xl border-none shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold">Upcoming Meetings</CardTitle>
            <Link to="/calendar" className="flex items-center gap-1 text-xs text-primary hover:underline">
              View All <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data?.meetings ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">No upcoming meetings.</p>
            ) : (
              data!.meetings.map((m) => (
                <div key={m.id} className="flex items-center gap-3 rounded-lg bg-muted/40 p-2.5">
                  <Calendar className="h-4 w-4 text-primary" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{m.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(m.start_time).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-none shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold">My Tasks</CardTitle>
            <Link to="/tasks" className="flex items-center gap-1 text-xs text-primary hover:underline">
              View All <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {(data?.tasks ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">No tasks due.</p>
            ) : (
              data!.tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-lg bg-muted/40 p-2.5">
                  <span className="flex items-center gap-2 text-xs font-medium">
                    <CheckSquare className="h-3.5 w-3.5 text-primary" />
                    {t.title}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-none shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">
            <Link to="/leads" className="rounded-lg bg-indigo-500/10 p-3 text-xs font-medium text-indigo-600 hover:bg-indigo-500/20">
              + Add Lead
            </Link>
            <Link to="/deals" className="rounded-lg bg-blue-500/10 p-3 text-xs font-medium text-blue-600 hover:bg-blue-500/20">
              + Create Deal
            </Link>
            <Link to="/calendar" className="rounded-lg bg-violet-500/10 p-3 text-xs font-medium text-violet-600 hover:bg-violet-500/20">
              + Meeting
            </Link>
            <Link to="/invoices" className="rounded-lg bg-emerald-500/10 p-3 text-xs font-medium text-emerald-600 hover:bg-emerald-500/20">
              + New Invoice
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
