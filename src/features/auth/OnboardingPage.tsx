import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Building2 } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from './AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const onboardingSchema = z.object({
  name: z.string().min(2, 'Organization name is required'),
  industry: z.string().min(2, 'Industry is required'),
  size: z.string().min(1, 'Company size is required'),
})

type OnboardingForm = z.infer<typeof onboardingSchema>

export function OnboardingPage() {
  const { user, refreshAuth, setActiveOrgId } = useAuth()
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingForm>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: { size: '10-50' },
  })

  const onSubmit = async (values: OnboardingForm) => {
    if (!user) return

    const slugBase = values.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    const slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`

    const { data: org, error: orgError } = await supabase.rpc('create_organization_with_admin', {
      p_name: values.name,
      p_slug: slug,
      p_industry: values.industry,
      p_size: values.size,
    })

    if (orgError || !org) {
      toast.error(orgError?.message ?? 'Failed to create organization')
      return
    }

    setActiveOrgId(org.id)
    await refreshAuth()
    toast.success(`Workspace "${org.name}" is ready!`)
    navigate('/')
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-[#0f172a] p-10 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 font-bold text-white shadow-md">
            N
          </div>
          <span className="text-lg font-bold tracking-wide">NEXORA CRM</span>
        </div>
        <div className="space-y-4">
          <h2 className="text-3xl font-bold leading-tight">
            Configure your isolated multi-tenant workspace.
          </h2>
          <p className="text-sm text-slate-400">
            Every organization gets dedicated PostgreSQL RLS isolation, custom roles, and audit logs.
          </p>
          <img
            src="/auth-team.jpg"
            alt="NEXORA CRM Workspace"
            className="w-full max-w-md rounded-2xl object-cover"
          />
        </div>
        <p className="text-xs text-slate-500">© {new Date().getFullYear()} NEXORA Enterprise CRM</p>
      </div>

      <div className="flex items-center justify-center bg-background p-6">
        <Card className="w-full max-w-lg border-none shadow-lg">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md lg:hidden">
              <Building2 className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl font-bold">Set up your Organization</CardTitle>
            <CardDescription>
              Each organization has an isolated multi-tenant workspace protected by PostgreSQL RLS.
            </CardDescription>
          </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="name">
                Organization Name
              </label>
              <Input id="name" placeholder="Acme Cloud Corp" {...register('name')} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="industry">
                Industry
              </label>
              <Input id="industry" placeholder="SaaS / IT Services" {...register('industry')} />
              {errors.industry && (
                <p className="text-xs text-destructive">{errors.industry.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="size">
                Company Size
              </label>
              <select
                id="size"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...register('size')}
              >
                <option value="1-10">1-10 employees</option>
                <option value="10-50">10-50 employees</option>
                <option value="50-200">50-200 employees</option>
                <option value="200+">200+ employees</option>
              </select>
            </div>

            <Button
              type="submit"
              className="w-full bg-gradient-to-r from-indigo-500 to-violet-600 text-white"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Creating workspace...' : 'Launch Workspace'}
            </Button>
          </form>
        </CardContent>
      </Card>
      </div>
    </div>
  )
}
