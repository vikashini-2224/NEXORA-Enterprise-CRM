-- ============================================================================
-- NEXORA CRM - Phase 2: Leads, Customers, Contacts, Deals & Sales Activities
-- ============================================================================

-- 1. Leads
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  company text,
  source text default 'Website',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'proposal', 'negotiation', 'converted', 'lost')),
  score integer not null default 50 check (score >= 0 and score <= 100),
  expected_revenue numeric(14, 2) not null default 0,
  next_follow_up timestamptz,
  assigned_to uuid references public.profiles(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.leads add column if not exists deleted_at timestamptz;
create index if not exists idx_leads_org_id on public.leads(org_id) where deleted_at is null;
create index if not exists idx_leads_status on public.leads(org_id, status) where deleted_at is null;

-- 2. Customers
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  industry text,
  website text,
  email text,
  phone text,
  address text,
  segment text default 'Enterprise',
  tags text[] not null default '{}',
  annual_revenue numeric(14, 2) default 0,
  owner_id uuid references public.profiles(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.customers add column if not exists deleted_at timestamptz;
create index if not exists idx_customers_org_id on public.customers(org_id) where deleted_at is null;

-- 3. Contacts
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  job_title text,
  is_primary boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.contacts add column if not exists deleted_at timestamptz;
create index if not exists idx_contacts_org_id on public.contacts(org_id) where deleted_at is null;
create index if not exists idx_contacts_customer_id on public.contacts(customer_id) where deleted_at is null;

-- 4. Deals (Kanban Pipeline)
create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  title text not null,
  stage text not null default 'new_opportunity' check (
    stage in ('new_opportunity', 'qualification', 'proposal', 'negotiation', 'won', 'lost')
  ),
  value numeric(14, 2) not null default 0,
  probability integer not null default 20 check (probability >= 0 and probability <= 100),
  expected_close_date date,
  owner_id uuid references public.profiles(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.deals add column if not exists deleted_at timestamptz;
create index if not exists idx_deals_org_id on public.deals(org_id) where deleted_at is null;
create index if not exists idx_deals_stage on public.deals(org_id, stage) where deleted_at is null;

-- 5. Sales Activities (Timeline for Leads, Customers, Deals)
create table if not exists public.sales_activities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  entity_type text not null check (entity_type in ('lead', 'customer', 'deal')),
  entity_id uuid not null,
  activity_type text not null default 'note' check (activity_type in ('note', 'call', 'email', 'meeting', 'status_change')),
  summary text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.sales_activities add column if not exists deleted_at timestamptz;
create index if not exists idx_sales_activities_entity on public.sales_activities(org_id, entity_type, entity_id) where deleted_at is null;

-- Triggers for updated_at & audit_logs
drop trigger if exists set_updated_at_leads on public.leads;
create trigger set_updated_at_leads before update on public.leads for each row execute function public.handle_updated_at();

drop trigger if exists set_updated_at_customers on public.customers;
create trigger set_updated_at_customers before update on public.customers for each row execute function public.handle_updated_at();

drop trigger if exists set_updated_at_contacts on public.contacts;
create trigger set_updated_at_contacts before update on public.contacts for each row execute function public.handle_updated_at();

drop trigger if exists set_updated_at_deals on public.deals;
create trigger set_updated_at_deals before update on public.deals for each row execute function public.handle_updated_at();

drop trigger if exists set_updated_at_sales_activities on public.sales_activities;
create trigger set_updated_at_sales_activities before update on public.sales_activities for each row execute function public.handle_updated_at();

drop trigger if exists audit_leads on public.leads;
create trigger audit_leads after insert or update or delete on public.leads for each row execute function public.log_audit_event();

drop trigger if exists audit_customers on public.customers;
create trigger audit_customers after insert or update or delete on public.customers for each row execute function public.log_audit_event();

drop trigger if exists audit_deals on public.deals;
create trigger audit_deals after insert or update or delete on public.deals for each row execute function public.log_audit_event();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.leads enable row level security;
alter table public.customers enable row level security;
alter table public.contacts enable row level security;
alter table public.deals enable row level security;
alter table public.sales_activities enable row level security;

-- Leads RLS
create policy "Org members can view leads"
  on public.leads for select
  using (deleted_at is null and public.is_org_member(org_id));

create policy "Sales and admins can manage leads"
  on public.leads for all
  using (public.has_org_role(org_id, array['super_admin', 'admin', 'sales_manager', 'sales_executive']::public.app_role[]))
  with check (public.has_org_role(org_id, array['super_admin', 'admin', 'sales_manager', 'sales_executive']::public.app_role[]));

-- Customers RLS
create policy "Org members can view customers"
  on public.customers for select
  using (deleted_at is null and public.is_org_member(org_id));

create policy "Sales and admins can manage customers"
  on public.customers for all
  using (public.has_org_role(org_id, array['super_admin', 'admin', 'sales_manager', 'sales_executive']::public.app_role[]))
  with check (public.has_org_role(org_id, array['super_admin', 'admin', 'sales_manager', 'sales_executive']::public.app_role[]));

-- Contacts RLS
create policy "Org members can view contacts"
  on public.contacts for select
  using (deleted_at is null and public.is_org_member(org_id));

create policy "Sales and admins can manage contacts"
  on public.contacts for all
  using (public.has_org_role(org_id, array['super_admin', 'admin', 'sales_manager', 'sales_executive']::public.app_role[]))
  with check (public.has_org_role(org_id, array['super_admin', 'admin', 'sales_manager', 'sales_executive']::public.app_role[]));

-- Deals RLS
create policy "Org members can view deals"
  on public.deals for select
  using (deleted_at is null and public.is_org_member(org_id));

create policy "Sales and admins can manage deals"
  on public.deals for all
  using (public.has_org_role(org_id, array['super_admin', 'admin', 'sales_manager', 'sales_executive']::public.app_role[]))
  with check (public.has_org_role(org_id, array['super_admin', 'admin', 'sales_manager', 'sales_executive']::public.app_role[]));

-- Sales Activities RLS
create policy "Org members can view sales activities"
  on public.sales_activities for select
  using (deleted_at is null and public.is_org_member(org_id));

create policy "Org members can create sales activities"
  on public.sales_activities for insert
  with check (public.is_org_member(org_id));
