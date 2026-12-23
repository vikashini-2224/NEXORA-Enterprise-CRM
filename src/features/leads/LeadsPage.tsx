import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowRightLeft, Download, Plus, Search, Upload } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import type { Lead, LeadPriority, LeadStatus } from '@/types/database'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

const STATUS_OPTIONS: LeadStatus[] = [
  'new',
  'contacted',
  'qualified',
  'proposal',
  'negotiation',
  'converted',
  'lost',
]

export function LeadsPage() {
  const { activeOrg, user } = useAuth()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [company, setCompany] = useState('')
  const [expectedRevenue, setExpectedRevenue] = useState('0')
  const [priority, setPriority] = useState<LeadPriority>('medium')

  const { data: leads = [], isLoading } = useQuery({
    queryKey: ['leads', activeOrg?.id, search, statusFilter],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      let query = supabase
        .from('leads')
        .select('*')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter)
      }
      if (search.trim()) {
        query = query.or(`name.ilike.%${search}%,company.ilike.%${search}%,email.ilike.%${search}%`)
      }

      const { data, error } = await query
      if (error) throw error
      return data as Lead[]
    },
  })

  const createLead = useMutation({
    mutationFn: async () => {
      if (!activeOrg || !user) return
      const { error } = await supabase.from('leads').insert({
        org_id: activeOrg.id,
        name,
        email: email || null,
        company: company || null,
        expected_revenue: Number(expectedRevenue) || 0,
        priority,
        created_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Lead created')
      setName('')
      setEmail('')
      setCompany('')
      setExpectedRevenue('0')
      setShowCreate(false)
      queryClient.invalidateQueries({ queryKey: ['leads', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const convertLead = useMutation({
    mutationFn: async (lead: Lead) => {
      if (!activeOrg || !user) return
      const { error: custError } = await supabase.from('customers').insert({
        org_id: activeOrg.id,
        name: lead.company || lead.name,
        email: lead.email,
        phone: lead.phone,
        annual_revenue: lead.expected_revenue,
        created_by: user.id,
      })
      if (custError) throw custError

      const { error: leadError } = await supabase
        .from('leads')
        .update({ status: 'converted' })
        .eq('id', lead.id)
      if (leadError) throw leadError
    },
    onSuccess: () => {
      toast.success('Lead converted to Customer')
      queryClient.invalidateQueries({ queryKey: ['leads', activeOrg?.id] })
      queryClient.invalidateQueries({ queryKey: ['customers', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const handleExportCsv = () => {
    const headers = ['Name', 'Email', 'Company', 'Status', 'Priority', 'Score', 'Expected Revenue']
    const rows = leads.map((l) => [
      l.name,
      l.email ?? '',
      l.company ?? '',
      l.status,
      l.priority,
      String(l.score),
      String(l.expected_revenue),
    ])
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nexora-leads-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !activeOrg || !user) return
    const text = await file.text()
    const lines = text.split(/\r?\n/).filter(Boolean).slice(1)
    const records = lines
      .map((line) => line.split(',').map((cell) => cell.replace(/^"|"$/g, '').trim()))
      .filter((cols) => cols[0])
      .map((cols) => ({
        org_id: activeOrg.id,
        name: cols[0],
        email: cols[1] || null,
        company: cols[2] || null,
        created_by: user.id,
      }))

    if (records.length === 0) {
      toast.error('No valid rows found in CSV')
      return
    }
    const { error } = await supabase.from('leads').insert(records)
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success(`Imported ${records.length} leads`)
    queryClient.invalidateQueries({ queryKey: ['leads', activeOrg.id] })
    e.target.value = ''
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
          <p className="text-sm text-muted-foreground">
            Capture, score, import/export, and convert leads into customers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium shadow-sm hover:bg-accent">
            <Upload className="h-4 w-4" />
            Import CSV
            <input type="file" accept=".csv" className="hidden" onChange={handleImportCsv} />
          </label>
          <Button variant="outline" onClick={handleExportCsv} disabled={leads.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            onClick={() => setShowCreate((v) => !v)}
            className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Add Lead
          </Button>
        </div>
      </div>

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create Lead</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (name) createLead.mutate()
              }}
              className="grid gap-3 sm:grid-cols-5"
            >
              <Input
                placeholder="Lead Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                placeholder="Company"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
              <Input
                type="number"
                placeholder="Expected Revenue"
                value={expectedRevenue}
                onChange={(e) => setExpectedRevenue(e.target.value)}
              />
              <div className="flex gap-2">
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as LeadPriority)}
                  className="h-9 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
                <Button type="submit" disabled={createLead.isPending}>
                  Save
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search leads by name, company, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <Card className="rounded-xl border-none shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading leads...</div>
          ) : leads.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No leads found. Create a lead or import a CSV to get started.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/30 text-xs font-medium text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Lead name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3 text-right">Est. Revenue</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {leads.map((lead, idx) => {
                    const avatarColors = [
                      'bg-amber-500',
                      'bg-indigo-500',
                      'bg-orange-500',
                      'bg-rose-500',
                      'bg-emerald-500',
                    ]
                    const statusColors: Record<string, string> = {
                      new: 'bg-indigo-500/10 text-indigo-600 border-indigo-200',
                      contacted: 'bg-amber-500/10 text-amber-600 border-amber-200',
                      qualified: 'bg-emerald-500/10 text-emerald-600 border-emerald-200',
                      proposal: 'bg-orange-500/10 text-orange-600 border-orange-200',
                      converted: 'bg-violet-500/10 text-violet-600 border-violet-200',
                    }
                    const priorityColors: Record<string, string> = {
                      high: 'bg-rose-500/10 text-rose-600 border-rose-200',
                      urgent: 'bg-rose-500/15 text-rose-700 border-rose-300',
                      medium: 'bg-amber-500/10 text-amber-600 border-amber-200',
                      low: 'bg-emerald-500/10 text-emerald-600 border-emerald-200',
                    }
                    return (
                      <tr key={lead.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${avatarColors[idx % avatarColors.length]}`}
                            >
                              {lead.name.charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <div className="font-medium">{lead.name}</div>
                              <div className="text-xs text-muted-foreground">{lead.company || '—'}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{lead.email || '—'}</td>
                        <td className="px-4 py-3 text-muted-foreground">{lead.source || 'Website'}</td>
                        <td className="px-4 py-3">
                          <Badge
                            variant="outline"
                            className={`capitalize ${statusColors[lead.status] ?? ''}`}
                          >
                            {lead.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant="outline"
                            className={`capitalize ${priorityColors[lead.priority] ?? ''}`}
                          >
                            {lead.priority}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-medium">
                          ${Number(lead.expected_revenue).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {lead.status !== 'converted' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => convertLead.mutate(lead)}
                              disabled={convertLead.isPending}
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                              Convert
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
