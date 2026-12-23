import { Building2, ShieldCheck, Users } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { ROLE_LABELS } from '@/types/database'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export function Phase1OverviewPage() {
  const { activeOrg, activeRole, profile } = useAuth()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome back, {profile?.full_name || 'Team Member'}
        </h1>
        <p className="text-sm text-muted-foreground">
          Phase 1 Foundation — Multi-tenant workspace, Auth, RBAC, and PostgreSQL RLS.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Organization</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{activeOrg?.name ?? '—'}</div>
            <p className="text-xs text-muted-foreground">{activeOrg?.industry ?? 'Enterprise'}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Your Role</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">
              {activeRole ? ROLE_LABELS[activeRole] : '—'}
            </div>
            <p className="text-xs text-muted-foreground">Enforced at database level</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Tenant Isolation</CardTitle>
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <Badge variant="default">PostgreSQL RLS Active</Badge>
            <CardDescription className="mt-2 text-xs">
              Cross-organization queries are blocked by Row Level Security.
            </CardDescription>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
