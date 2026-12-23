-- ============================================================================
-- NEXORA CRM - Phase 1: Core Multi-Tenant Architecture, Auth, Roles & RLS
-- ============================================================================

-- Enable required extensions
create extension if not exists "pgcrypto";

-- 1. Role Enum (7 Enterprise Roles)
do $$ begin
  create type public.app_role as enum (
    'super_admin',
    'admin',
    'sales_manager',
    'sales_executive',
    'support_agent',
    'finance',
    'viewer'
  );
exception
  when duplicate_object then null;
end $$;

-- 2. Organizations (Tenant Root)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  industry text,
  size text,
  website text,
  logo_url text,
  settings jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.organizations add column if not exists deleted_at timestamptz;
create index if not exists idx_organizations_slug on public.organizations(slug) where deleted_at is null;

-- 3. Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  phone text,
  job_title text,
  is_super_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Organization Members (Tenant Membership + RBAC Role)
create table if not exists public.org_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null default 'viewer',
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (org_id, user_id)
);

create index if not exists idx_org_members_org_id on public.org_members(org_id) where deleted_at is null;
create index if not exists idx_org_members_user_id on public.org_members(user_id) where deleted_at is null;

-- 5. Organization Invitations
create table if not exists public.org_invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role public.app_role not null default 'viewer',
  token uuid not null default gen_random_uuid() unique,
  invited_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_org_invitations_org_id on public.org_invitations(org_id) where deleted_at is null;
create index if not exists idx_org_invitations_email on public.org_invitations(email) where deleted_at is null;

-- 6. Audit Logs (Immutable, Trigger-Populated)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_org_id_created_at on public.audit_logs(org_id, created_at desc);

-- ============================================================================
-- Helper Functions for RLS & Triggers
-- ============================================================================

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.is_org_member(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.org_members m
    where m.org_id = target_org_id
      and m.user_id = auth.uid()
      and m.is_active = true
      and m.deleted_at is null
  );
$$;

create or replace function public.has_org_role(target_org_id uuid, allowed_roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.org_members m
    where m.org_id = target_org_id
      and m.user_id = auth.uid()
      and m.is_active = true
      and m.deleted_at is null
      and m.role = any(allowed_roles)
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Generic Audit Trigger Function
create or replace function public.log_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_record_id uuid;
begin
  if tg_op = 'DELETE' then
    v_org_id := old.org_id;
    v_record_id := old.id;
    insert into public.audit_logs (org_id, actor_id, table_name, record_id, action, old_data)
    values (v_org_id, auth.uid(), tg_table_name, v_record_id, tg_op, to_jsonb(old));
    return old;
  elsif tg_op = 'UPDATE' then
    v_org_id := new.org_id;
    v_record_id := new.id;
    insert into public.audit_logs (org_id, actor_id, table_name, record_id, action, old_data, new_data)
    values (v_org_id, auth.uid(), tg_table_name, v_record_id, tg_op, to_jsonb(old), to_jsonb(new));
    return new;
  elsif tg_op = 'INSERT' then
    v_org_id := new.org_id;
    v_record_id := new.id;
    insert into public.audit_logs (org_id, actor_id, table_name, record_id, action, new_data)
    values (v_org_id, auth.uid(), tg_table_name, v_record_id, tg_op, to_jsonb(new));
    return new;
  end if;
  return null;
end;
$$;

-- Apply updated_at triggers
drop trigger if exists set_updated_at_organizations on public.organizations;
create trigger set_updated_at_organizations before update on public.organizations for each row execute function public.handle_updated_at();

drop trigger if exists set_updated_at_profiles on public.profiles;
create trigger set_updated_at_profiles before update on public.profiles for each row execute function public.handle_updated_at();

drop trigger if exists set_updated_at_org_members on public.org_members;
create trigger set_updated_at_org_members before update on public.org_members for each row execute function public.handle_updated_at();

drop trigger if exists set_updated_at_org_invitations on public.org_invitations;
create trigger set_updated_at_org_invitations before update on public.org_invitations for each row execute function public.handle_updated_at();

-- Apply audit triggers
drop trigger if exists audit_org_members on public.org_members;
create trigger audit_org_members after insert or update or delete on public.org_members for each row execute function public.log_audit_event();

drop trigger if exists audit_org_invitations on public.org_invitations;
create trigger audit_org_invitations after insert or update or delete on public.org_invitations for each row execute function public.log_audit_event();

-- ============================================================================
-- Enable Row Level Security (RLS)
-- ============================================================================

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.org_members enable row level security;
alter table public.org_invitations enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles Policies
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Organizations Policies
drop policy if exists "Members can view their organizations" on public.organizations;
create policy "Members can view their organizations"
  on public.organizations for select
  using (deleted_at is null and public.is_org_member(id));

drop policy if exists "Authenticated users can create organizations" on public.organizations;
create policy "Authenticated users can create organizations"
  on public.organizations for insert
  with check (auth.uid() is not null);

drop policy if exists "Admins can update their organization" on public.organizations;
create policy "Admins can update their organization"
  on public.organizations for update
  using (public.has_org_role(id, array['super_admin', 'admin']::public.app_role[]));

-- Org Members Policies
drop policy if exists "Members can view teammates in their org" on public.org_members;
create policy "Members can view teammates in their org"
  on public.org_members for select
  using (deleted_at is null and public.is_org_member(org_id));

drop policy if exists "Admins can manage org members" on public.org_members;
create policy "Admins can manage org members"
  on public.org_members for all
  using (public.has_org_role(org_id, array['super_admin', 'admin']::public.app_role[]))
  with check (public.has_org_role(org_id, array['super_admin', 'admin']::public.app_role[]));

-- Org Invitations Policies
drop policy if exists "Admins can view and manage invitations" on public.org_invitations;
create policy "Admins can view and manage invitations"
  on public.org_invitations for all
  using (public.has_org_role(org_id, array['super_admin', 'admin']::public.app_role[]))
  with check (public.has_org_role(org_id, array['super_admin', 'admin']::public.app_role[]));

-- Audit Logs Policies (Read-only for Admins)
drop policy if exists "Admins can view org audit logs" on public.audit_logs;
create policy "Admins can view org audit logs"
  on public.audit_logs for select
  using (public.has_org_role(org_id, array['super_admin', 'admin']::public.app_role[]));
