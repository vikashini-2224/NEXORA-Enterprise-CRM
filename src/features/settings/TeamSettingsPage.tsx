import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { UserPlus } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { ROLE_LABELS, type AppRole, type OrgMember } from '@/types/database'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

export function TeamSettingsPage() {
  const { activeOrg, activeRole, user } = useAuth()
  const queryClient = useQueryClient()
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<AppRole>('sales_executive')

  const isAdmin = activeRole === 'admin' || activeRole === 'super_admin'

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['org-members', activeOrg?.id],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('org_members')
        .select('*, profile:profiles(*)')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
      if (error) throw error
      return data as OrgMember[]
    },
  })

  const inviteMutation = useMutation({
    mutationFn: async () => {
      if (!activeOrg || !user) return
      const { error } = await supabase.from('org_invitations').insert({
        org_id: activeOrg.id,
        email: inviteEmail,
        role: inviteRole,
        invited_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success(`Invitation created for ${inviteEmail}`)
      setInviteEmail('')
      queryClient.invalidateQueries({ queryKey: ['org-members', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Team & Roles</h1>
        <p className="text-sm text-muted-foreground">
          Manage members and RBAC permissions for {activeOrg?.name}.
        </p>
      </div>

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invite Team Member</CardTitle>
            <CardDescription>
              Invitations are scoped to {activeOrg?.name} and enforced by RLS.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (inviteEmail) inviteMutation.mutate()
              }}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <Input
                type="email"
                placeholder="colleague@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
                className="sm:max-w-xs"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as AppRole)}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                {Object.entries(ROLE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <Button type="submit" disabled={inviteMutation.isPending}>
                <UserPlus className="h-4 w-4" />
                {inviteMutation.isPending ? 'Inviting...' : 'Send Invite'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active Members</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading members...</p>
          ) : members.length === 0 ? (
            <p className="text-sm text-muted-foreground">No members found.</p>
          ) : (
            <div className="divide-y">
              {members.map((member) => (
                <div key={member.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium">
                      {member.profile?.full_name || member.profile?.email}
                    </p>
                    <p className="text-xs text-muted-foreground">{member.profile?.email}</p>
                  </div>
                  <Badge variant="secondary">{ROLE_LABELS[member.role]}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
