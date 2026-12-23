import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { DEAL_STAGES, type Deal, type DealStage } from '@/types/database'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

export function DealsPage() {
  const { activeOrg, user } = useAuth()
  const queryClient = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [title, setTitle] = useState('')
  const [value, setValue] = useState('10000')
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null)

  const { data: deals = [], isLoading } = useQuery({
    queryKey: ['deals', activeOrg?.id],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('deals')
        .select('*, customer:customers(id, name)')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Deal[]
    },
  })

  const createDeal = useMutation({
    mutationFn: async () => {
      if (!activeOrg || !user) return
      const { error } = await supabase.from('deals').insert({
        org_id: activeOrg.id,
        title,
        value: Number(value) || 0,
        stage: 'new_opportunity',
        probability: 20,
        created_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Deal created')
      setTitle('')
      setValue('10000')
      setShowCreate(false)
      queryClient.invalidateQueries({ queryKey: ['deals', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const moveDeal = useMutation({
    mutationFn: async ({ dealId, stage }: { dealId: string; stage: DealStage }) => {
      const stageMeta = DEAL_STAGES.find((s) => s.id === stage)
      const { error } = await supabase
        .from('deals')
        .update({ stage, probability: stageMeta?.defaultProbability ?? 50 })
        .eq('id', dealId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deals', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const totalPipeline = deals
    .filter((d) => d.stage !== 'lost')
    .reduce((sum, d) => sum + Number(d.value), 0)

  const weightedForecast = deals
    .filter((d) => d.stage !== 'lost')
    .reduce((sum, d) => sum + (Number(d.value) * d.probability) / 100, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Deals Pipeline</h1>
          <p className="text-sm text-muted-foreground">
            Pipeline: ${totalPipeline.toLocaleString()} · Weighted Forecast: $
            {Math.round(weightedForecast).toLocaleString()}
          </p>
        </div>
        <Button
          onClick={() => setShowCreate((v) => !v)}
          className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          Add Deal
        </Button>
      </div>

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create Deal</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (title) createDeal.mutate()
              }}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <Input
                placeholder="Deal Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="flex-1"
              />
              <Input
                type="number"
                placeholder="Deal Value ($)"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="sm:w-44"
              />
              <Button type="submit" disabled={createDeal.isPending}>
                Save Deal
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading pipeline...</p>
      ) : (
        <div className="grid gap-4 overflow-x-auto pb-4 md:grid-cols-3 lg:grid-cols-6">
          {DEAL_STAGES.map((stage) => {
            const stageDeals = deals.filter((d) => d.stage === stage.id)
            const stageValue = stageDeals.reduce((sum, d) => sum + Number(d.value), 0)

            return (
              <div
                key={stage.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedDealId) {
                    moveDeal.mutate({ dealId: draggedDealId, stage: stage.id })
                    setDraggedDealId(null)
                  }
                }}
                className="flex min-h-[380px] flex-col rounded-xl border bg-card/60 p-3 shadow-sm"
              >
                <div className="mb-3 flex items-center justify-between rounded-lg bg-muted/60 px-2.5 py-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    {stage.label}
                  </span>
                  <Badge variant="secondary" className="text-[10px]">
                    {stageDeals.length}
                  </Badge>
                </div>
                <p className="mb-3 text-xs text-muted-foreground">
                  ${stageValue.toLocaleString()}
                </p>

                <div className="flex-1 space-y-2">
                  {stageDeals.map((deal) => (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={() => setDraggedDealId(deal.id)}
                      className="cursor-grab rounded-md border bg-card p-3 shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing"
                    >
                      <p className="text-sm font-medium">{deal.title}</p>
                      <p className="mt-1 text-xs font-semibold text-primary">
                        ${Number(deal.value).toLocaleString()}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{deal.customer?.name || 'No account'}</span>
                        <span>{deal.probability}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
