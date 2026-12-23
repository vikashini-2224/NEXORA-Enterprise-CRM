import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CheckCircle2, Clock, Plus } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

interface TicketRow {
  id: string
  subject: string
  priority: string
  status: string
  sla_due_at: string
}

export function HelpdeskPage() {
  const { activeOrg, user } = useAuth()
  const queryClient = useQueryClient()
  const [subject, setSubject] = useState('')
  const [priority, setPriority] = useState('medium')

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['tickets', activeOrg?.id],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('support_tickets')
        .select('id, subject, priority, status, sla_due_at')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as TicketRow[]
    },
  })

  const createTicket = useMutation({
    mutationFn: async () => {
      if (!activeOrg || !user) return
      const { error } = await supabase.from('support_tickets').insert({
        org_id: activeOrg.id,
        subject,
        priority,
        created_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Support ticket created')
      setSubject('')
      queryClient.invalidateQueries({ queryKey: ['tickets', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const resolveTicket = useMutation({
    mutationFn: async (ticketId: string) => {
      const { error } = await supabase
        .from('support_tickets')
        .update({ status: 'resolved' })
        .eq('id', ticketId)
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Ticket marked as resolved')
      queryClient.invalidateQueries({ queryKey: ['tickets', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const openCount = tickets.filter((t) => t.status === 'open').length
  const pendingCount = tickets.filter((t) => t.status === 'in_progress').length
  const resolvedCount = tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Helpdesk</h1>
        <p className="text-sm text-muted-foreground">
          Support tickets from your customers with SLA tracking.
        </p>
      </div>

      {/* 3 Summary Cards (matching PDF Page 8) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="rounded-xl border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Open</p>
            <p className="mt-1 text-2xl font-bold">{openCount}</p>
          </CardContent>
        </Card>
        <Card className="rounded-xl border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">In Progress</p>
            <p className="mt-1 text-2xl font-bold">{pendingCount}</p>
          </CardContent>
        </Card>
        <Card className="rounded-xl border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Resolved</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">{resolvedCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl border-none shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">New Support Ticket</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (subject) createTicket.mutate()
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <Input
              placeholder="Ticket subject..."
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              className="flex-1"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <Button
              type="submit"
              disabled={createTicket.isPending}
              className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white"
            >
              <Plus className="h-4 w-4" />
              Create Ticket
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="rounded-xl border-none shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Loading tickets...</p>
          ) : tickets.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              No support tickets open.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/30 text-xs font-medium text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">SLA Due</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {tickets.map((t) => (
                    <tr key={t.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium">{t.subject}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(t.sla_due_at).toLocaleDateString()}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="capitalize">
                          {t.priority}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={t.status === 'resolved' ? 'default' : 'secondary'}
                          className="capitalize"
                        >
                          {t.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {t.status !== 'resolved' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => resolveTicket.mutate(t.id)}
                            disabled={resolveTicket.isPending}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Resolve
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
