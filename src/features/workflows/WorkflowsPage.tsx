import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus, Zap } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

interface WorkflowRow {
  id: string
  name: string
  trigger_event: string
  action_type: string
  is_active: boolean
}

export function WorkflowsPage() {
  const { activeOrg, user } = useAuth()
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [triggerEvent, setTriggerEvent] = useState('lead.created')
  const [actionType, setActionType] = useState('notify_sales_manager')

  const { data: workflows = [], isLoading } = useQuery({
    queryKey: ['workflows', activeOrg?.id],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workflows')
        .select('id, name, trigger_event, action_type, is_active')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
      if (error) throw error
      return data as WorkflowRow[]
    },
  })

  const createWorkflow = useMutation({
    mutationFn: async () => {
      if (!activeOrg || !user) return
      const { error } = await supabase.from('workflows').insert({
        org_id: activeOrg.id,
        name,
        trigger_event: triggerEvent,
        action_type: actionType,
        created_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Workflow rule created')
      setName('')
      queryClient.invalidateQueries({ queryKey: ['workflows', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const toggleWorkflow = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('workflows')
        .update({ is_active: !isActive })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Workflows</h1>
        <p className="text-sm text-muted-foreground">Trigger-based CRM automation rules.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create Automation Rule</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (name) createWorkflow.mutate()
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <Input
              placeholder="Rule name..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="flex-1"
            />
            <select
              value={triggerEvent}
              onChange={(e) => setTriggerEvent(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="lead.created">On Lead Created</option>
              <option value="deal.won">On Deal Won</option>
              <option value="ticket.urgent">On Urgent Ticket</option>
            </select>
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="notify_sales_manager">Notify Sales Manager</option>
              <option value="create_follow_up_task">Create Follow-up Task</option>
            </select>
            <Button type="submit" disabled={createWorkflow.isPending}>
              <Plus className="h-4 w-4" />
              Add Rule
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-3">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading workflows...</p>
        ) : workflows.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              No automation rules configured.
            </CardContent>
          </Card>
        ) : (
          workflows.map((w) => (
            <Card key={w.id} className="rounded-xl border-none shadow-sm">
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={w.is_active}
                    onChange={() => toggleWorkflow.mutate({ id: w.id, isActive: w.is_active })}
                    className="h-4 w-4 rounded border-input accent-indigo-600"
                  />
                  <Zap className="h-4 w-4 text-amber-500" />
                  <div>
                    <p className="font-medium">{w.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {w.trigger_event} → {w.action_type}
                    </p>
                  </div>
                </div>
                <Badge
                  variant={w.is_active ? 'default' : 'secondary'}
                  className={w.is_active ? 'bg-emerald-500/15 text-emerald-600' : ''}
                >
                  {w.is_active ? 'Active' : 'Paused'}
                </Badge>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
