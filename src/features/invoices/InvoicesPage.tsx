import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus, Printer } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

interface InvoiceRow {
  id: string
  invoice_number: string
  doc_type: 'quote' | 'invoice'
  status: string
  subtotal: number
  tax_rate: number
  total: number
  due_date: string | null
}

export function InvoicesPage() {
  const { activeOrg, user } = useAuth()
  const queryClient = useQueryClient()
  const [docType, setDocType] = useState<'invoice' | 'quote'>('invoice')
  const [subtotal, setSubtotal] = useState('1000')
  const [taxRate, setTaxRate] = useState('10')
  const [dueDate, setDueDate] = useState('')

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices', activeOrg?.id],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('invoices')
        .select('id, invoice_number, doc_type, status, subtotal, tax_rate, total, due_date')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as InvoiceRow[]
    },
  })

  const createInvoice = useMutation({
    mutationFn: async () => {
      if (!activeOrg || !user) return
      const sub = Number(subtotal) || 0
      const tax = Number(taxRate) || 0
      const total = sub + (sub * tax) / 100
      const prefix = docType === 'quote' ? 'QT' : 'INV'
      const invoiceNumber = `${prefix}-${Date.now().toString().slice(-6)}`

      const { error } = await supabase.from('invoices').insert({
        org_id: activeOrg.id,
        invoice_number: invoiceNumber,
        doc_type: docType,
        subtotal: sub,
        tax_rate: tax,
        total,
        due_date: dueDate || null,
        created_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Document created')
      queryClient.invalidateQueries({ queryKey: ['invoices', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Quotes & Invoices</h1>
          <p className="text-sm text-muted-foreground">
            Generate quotes and invoices with tax calculation and PDF print export.
          </p>
        </div>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Export PDF
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create Quote / Invoice</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              createInvoice.mutate()
            }}
            className="grid gap-3 sm:grid-cols-5"
          >
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as 'invoice' | 'quote')}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="invoice">Invoice</option>
              <option value="quote">Quote</option>
            </select>
            <Input
              type="number"
              placeholder="Subtotal ($)"
              value={subtotal}
              onChange={(e) => setSubtotal(e.target.value)}
              required
            />
            <Input
              type="number"
              placeholder="Tax (%)"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
            />
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            <Button type="submit" disabled={createInvoice.isPending}>
              <Plus className="h-4 w-4" />
              Create
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Loading...</p>
          ) : invoices.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              No quotes or invoices yet.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Number</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-4 py-3 font-medium">{inv.invoice_number}</td>
                    <td className="px-4 py-3 capitalize">{inv.doc_type}</td>
                    <td className="px-4 py-3">
                      <Badge variant="secondary" className="capitalize">
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      ${Number(inv.total).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
