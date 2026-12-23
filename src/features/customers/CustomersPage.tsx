import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, Mail, Phone, Plus, Search } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import type { Customer } from '@/types/database'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

export function CustomersPage() {
  const { activeOrg, user } = useAuth()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [activeTab, setActiveTab] = useState<'Overview' | 'Activities' | 'Deals' | 'Invoices' | 'Notes'>('Overview')
  const [name, setName] = useState('')
  const [industry, setIndustry] = useState('')
  const [email, setEmail] = useState('')
  const [segment, setSegment] = useState('Enterprise')

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers', activeOrg?.id, search],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      let query = supabase
        .from('customers')
        .select('*')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })

      if (search.trim()) {
        query = query.or(`name.ilike.%${search}%,industry.ilike.%${search}%,email.ilike.%${search}%`)
      }

      const { data, error } = await query
      if (error) throw error
      return data as Customer[]
    },
  })

  const createCustomer = useMutation({
    mutationFn: async () => {
      if (!activeOrg || !user) return
      const { error } = await supabase.from('customers').insert({
        org_id: activeOrg.id,
        name,
        industry: industry || null,
        email: email || null,
        segment,
        created_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Customer created')
      setName('')
      setIndustry('')
      setEmail('')
      setShowCreate(false)
      queryClient.invalidateQueries({ queryKey: ['customers', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  if (selectedCustomer) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <button
              type="button"
              onClick={() => setSelectedCustomer(null)}
              className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Customers
            </button>
            <h1 className="text-2xl font-bold tracking-tight">Customer details</h1>
            <p className="text-sm text-muted-foreground">Customers / {selectedCustomer.name}</p>
          </div>
          <Button className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white">
            Send message
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b pb-2">
          {(['Overview', 'Activities', 'Deals', 'Invoices', 'Notes'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === tab
                  ? 'bg-indigo-500/10 text-indigo-600'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="rounded-xl border-none shadow-sm lg:col-span-4">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-rose-400 to-orange-400 text-lg font-bold text-white">
                  {selectedCustomer.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="font-semibold">{selectedCustomer.name}</h2>
                  <Badge variant="outline" className="mt-1 bg-emerald-500/10 text-emerald-600">
                    Active
                  </Badge>
                </div>
              </div>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  {selectedCustomer.email || '—'}
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  {selectedCustomer.phone || '—'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary">{selectedCustomer.segment || 'Enterprise'}</Badge>
                {selectedCustomer.industry && (
                  <Badge variant="secondary">{selectedCustomer.industry}</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Customer since {new Date(selectedCustomer.created_at).toLocaleDateString()}
              </p>
            </CardContent>
          </Card>

          <div className="space-y-4 lg:col-span-8">
            <div className="grid gap-4 sm:grid-cols-3">
              <Card className="rounded-xl border-none shadow-sm">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">Annual Revenue</p>
                  <p className="mt-1 text-2xl font-bold">
                    ${Number(selectedCustomer.annual_revenue ?? 0).toLocaleString()}
                  </p>
                </CardContent>
              </Card>
              <Card className="rounded-xl border-none shadow-sm">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">Segment</p>
                  <p className="mt-1 text-2xl font-bold">{selectedCustomer.segment || 'Standard'}</p>
                </CardContent>
              </Card>
              <Card className="rounded-xl border-none shadow-sm">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">Status</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-600">Active</p>
                </CardContent>
              </Card>
            </div>

            <Card className="rounded-xl border-none shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">{activeTab}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {selectedCustomer.notes || 'No recent activities or notes recorded yet.'}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
          <p className="text-sm text-muted-foreground">
            Account directory, segmentation, and customer profiles.
          </p>
        </div>
        <Button
          onClick={() => setShowCreate((v) => !v)}
          className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          Add customer
        </Button>
      </div>

      {showCreate && (
        <Card className="rounded-xl border-none shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Add Customer Account</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (name) createCustomer.mutate()
              }}
              className="grid gap-3 sm:grid-cols-4"
            >
              <Input
                placeholder="Company / Customer Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                placeholder="Industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
              />
              <Input
                type="email"
                placeholder="Primary Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <div className="flex gap-2">
                <select
                  value={segment}
                  onChange={(e) => setSegment(e.target.value)}
                  className="h-9 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="Enterprise">Enterprise</option>
                  <option value="Mid-Market">Mid-Market</option>
                  <option value="SMB">SMB</option>
                </select>
                <Button type="submit" disabled={createCustomer.isPending}>
                  Save
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search customers..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading customers...</p>
      ) : customers.length === 0 ? (
        <Card className="rounded-xl border-none shadow-sm">
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No customers yet. Convert a lead or add a customer account.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {customers.map((customer) => (
            <Card
              key={customer.id}
              onClick={() => setSelectedCustomer(customer)}
              className="cursor-pointer rounded-xl border-none shadow-sm transition-shadow hover:shadow-md"
            >
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-semibold text-white">
                    {customer.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <CardTitle className="text-base">{customer.name}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {customer.industry || 'General'}
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600">
                  Active
                </Badge>
              </CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                <p>Email: {customer.email || '—'}</p>
                <p>
                  Annual Revenue:{' '}
                  {customer.annual_revenue
                    ? `$${Number(customer.annual_revenue).toLocaleString()}`
                    : '—'}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
