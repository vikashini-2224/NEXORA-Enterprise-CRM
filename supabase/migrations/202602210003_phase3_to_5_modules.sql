-- ============================================================================
-- NEXORA CRM - Phases 3, 4 & 5: Tasks, Meetings, Invoices, Helpdesk, Chat, Docs, Workflows
-- ============================================================================

-- 1. Tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'in_review', 'completed')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  due_date timestamptz,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.tasks add column if not exists deleted_at timestamptz;
create index if not exists idx_tasks_org_id on public.tasks(org_id) where deleted_at is null;

-- 2. Meetings / Calendar
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  meeting_type text not null default 'call' check (meeting_type in ('call', 'video', 'in_person', 'follow_up')),
  start_time timestamptz not null,
  end_time timestamptz,
  location text,
  notes text,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.meetings add column if not exists deleted_at timestamptz;
create index if not exists idx_meetings_org_id on public.meetings(org_id) where deleted_at is null;

-- 3. Invoices & Quotes
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  invoice_number text not null,
  doc_type text not null default 'invoice' check (doc_type in ('quote', 'invoice')),
  status text not null default 'pending' check (status in ('draft', 'pending', 'paid', 'overdue', 'partially_paid')),
  subtotal numeric(14, 2) not null default 0,
  tax_rate numeric(5, 2) not null default 0,
  total numeric(14, 2) not null default 0,
  due_date date,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.invoices add column if not exists deleted_at timestamptz;
create index if not exists idx_invoices_org_id on public.invoices(org_id) where deleted_at is null;

-- 4. Support Tickets (Helpdesk)
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  subject text not null,
  description text,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  sla_due_at timestamptz not null default (now() + interval '24 hours'),
  assigned_to uuid references public.profiles(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.support_tickets add column if not exists deleted_at timestamptz;
create index if not exists idx_support_tickets_org_id on public.support_tickets(org_id) where deleted_at is null;

-- 5. Team Chat Messages (Realtime)
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  channel text not null default 'general',
  sender_id uuid references public.profiles(id) on delete set null,
  content text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.chat_messages add column if not exists deleted_at timestamptz;
create index if not exists idx_chat_messages_org_id on public.chat_messages(org_id, created_at desc) where deleted_at is null;

-- 6. Documents Metadata (Supabase Storage)
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  storage_path text not null,
  mime_type text,
  size_bytes bigint default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.documents add column if not exists deleted_at timestamptz;
create index if not exists idx_documents_org_id on public.documents(org_id) where deleted_at is null;

-- 7. Workflows (Trigger-based Automation Rules)
create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  trigger_event text not null,
  action_type text not null,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.workflows add column if not exists deleted_at timestamptz;
create index if not exists idx_workflows_org_id on public.workflows(org_id) where deleted_at is null;

-- Enable RLS on all tables
alter table public.tasks enable row level security;
alter table public.meetings enable row level security;
alter table public.invoices enable row level security;
alter table public.support_tickets enable row level security;
alter table public.chat_messages enable row level security;
alter table public.documents enable row level security;
alter table public.workflows enable row level security;

-- Tenant-isolated RLS policies
create policy "Org members can manage tasks" on public.tasks for all
  using (deleted_at is null and public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create policy "Org members can manage meetings" on public.meetings for all
  using (deleted_at is null and public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create policy "Org members can view invoices" on public.invoices for select
  using (deleted_at is null and public.is_org_member(org_id));

create policy "Finance and admins can manage invoices" on public.invoices for all
  using (public.has_org_role(org_id, array['super_admin', 'admin', 'finance', 'sales_manager']::public.app_role[]))
  with check (public.has_org_role(org_id, array['super_admin', 'admin', 'finance', 'sales_manager']::public.app_role[]));

create policy "Org members can manage support tickets" on public.support_tickets for all
  using (deleted_at is null and public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create policy "Org members can manage chat messages" on public.chat_messages for all
  using (deleted_at is null and public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create policy "Org members can manage documents" on public.documents for all
  using (deleted_at is null and public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create policy "Admins can manage workflows" on public.workflows for all
  using (public.has_org_role(org_id, array['super_admin', 'admin']::public.app_role[]))
  with check (public.has_org_role(org_id, array['super_admin', 'admin']::public.app_role[]));
