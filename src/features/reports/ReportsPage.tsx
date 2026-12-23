import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export function ReportsPage() {
  const { activeOrg } = useAuth()

  const { data: deals = [] } = useQuery({
    queryKey: ['report-deals', activeOrg?.id],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('deals')
        .select('title, stage, value, probability, created_at')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
      if (error) throw error
      return data
    },
  })

  const exportCsv = () => {
    const headers = ['Title', 'Stage', 'Value', 'Probability', 'Created At']
    const rows = deals.map((d) => [d.title, d.stage, String(d.value), String(d.probability), d.created_at])
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nexora-report-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports & Analytics</h1>
          <p className="text-sm text-muted-foreground">Export pipeline and revenue reports.</p>
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={deals.length === 0}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <Card className="rounded-xl border-none shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Deals & Revenue Summary ({deals.length} records)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg bg-muted/40 p-4">
            <p className="text-xs text-muted-foreground">Total Pipeline Value</p>
            <p className="mt-1 text-2xl font-bold">
              ${deals.reduce((sum, d) => sum + Number(d.value), 0).toLocaleString()}
            </p>
          </div>
          <div className="rounded-lg bg-muted/40 p-4">
            <p className="text-xs text-muted-foreground">Won Deals</p>
            <p className="mt-1 text-2xl font-bold">
              {deals.filter((d) => d.stage === 'won').length}
            </p>
          </div>
          <div className="rounded-lg bg-muted/40 p-4">
            <p className="text-xs text-muted-foreground">Avg. Probability</p>
            <p className="mt-1 text-2xl font-bold">
              {deals.length
                ? Math.round(deals.reduce((s, d) => s + d.probability, 0) / deals.length)
                : 0}
              %
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
