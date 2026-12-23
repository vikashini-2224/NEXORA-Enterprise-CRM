export type AppRole =
  | 'super_admin'
  | 'admin'
  | 'sales_manager'
  | 'sales_executive'
  | 'support_agent'
  | 'finance'
  | 'viewer'

export interface Organization {
  id: string
  name: string
  slug: string
  industry: string | null
  size: string | null
  website: string | null
  logo_url: string | null
  settings: Record<string, unknown>
  created_by: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface Profile {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  phone: string | null
  job_title: string | null
  is_super_admin: boolean
  created_at: string
  updated_at: string
}

export interface OrgMember {
  id: string
  org_id: string
  user_id: string
  role: AppRole
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
  organization?: Organization
  profile?: Profile
}

export interface OrgInvitation {
  id: string
  org_id: string
  email: string
  role: AppRole
  token: string
  invited_by: string | null
  accepted_at: string | null
  expires_at: string
  created_at: string
}

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  sales_manager: 'Sales Manager',
  sales_executive: 'Sales Executive',
  support_agent: 'Support Agent',
  finance: 'Finance',
  viewer: 'Viewer',
}

export type LeadStatus =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'proposal'
  | 'negotiation'
  | 'converted'
  | 'lost'

export type LeadPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface Lead {
  id: string
  org_id: string
  name: string
  email: string | null
  phone: string | null
  company: string | null
  source: string | null
  priority: LeadPriority
  status: LeadStatus
  score: number
  expected_revenue: number
  next_follow_up: string | null
  assigned_to: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface Customer {
  id: string
  org_id: string
  name: string
  industry: string | null
  website: string | null
  email: string | null
  phone: string | null
  address: string | null
  segment: string | null
  tags: string[]
  annual_revenue: number | null
  owner_id: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface Contact {
  id: string
  org_id: string
  customer_id: string
  full_name: string
  email: string | null
  phone: string | null
  job_title: string | null
  is_primary: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type DealStage =
  | 'new_opportunity'
  | 'qualification'
  | 'proposal'
  | 'negotiation'
  | 'won'
  | 'lost'

export interface Deal {
  id: string
  org_id: string
  customer_id: string | null
  title: string
  stage: DealStage
  value: number
  probability: number
  expected_close_date: string | null
  owner_id: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
  customer?: Pick<Customer, 'id' | 'name'> | null
}

export const DEAL_STAGES: { id: DealStage; label: string; defaultProbability: number }[] = [
  { id: 'new_opportunity', label: 'New Opportunity', defaultProbability: 20 },
  { id: 'qualification', label: 'Qualification', defaultProbability: 40 },
  { id: 'proposal', label: 'Proposal', defaultProbability: 60 },
  { id: 'negotiation', label: 'Negotiation', defaultProbability: 80 },
  { id: 'won', label: 'Won', defaultProbability: 100 },
  { id: 'lost', label: 'Lost', defaultProbability: 0 },
]
