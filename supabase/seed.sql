-- ============================================================================
-- NEXORA CRM - Development Seed Data
-- Note: Run after creating test users in Supabase Auth, or use in local dev.
-- ============================================================================

-- Example organizations for multi-tenant isolation testing
insert into public.organizations (id, name, slug, industry, size)
values
  ('11111111-1111-1111-1111-111111111111', 'Acme Cloud Corp', 'acme-cloud', 'SaaS / IT Services', '50-200'),
  ('22222222-2222-2222-2222-222222222222', 'Zenith Realty Group', 'zenith-realty', 'Real Estate', '10-50')
on conflict (id) do nothing;
