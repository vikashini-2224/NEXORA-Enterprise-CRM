# NEXORA CRM — Enterprise Multi-Tenant B2B Platform

Production-grade multi-tenant B2B CRM built with React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form + Zod, and Supabase (Auth, PostgreSQL, RLS, Storage, Realtime).

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set your Supabase project URL and anon key:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```
   *(Never expose `service_role` in frontend code.)*

3. **Run Supabase migrations:**
   Apply the SQL migrations in `supabase/migrations/` in order:
   - `202602210001_phase1_core_rls.sql`
   - `202602210002_phase2_crm_core.sql`
   - `202602210003_phase3_to_5_modules.sql`

4. **Run locally:**
   ```bash
   npm run dev
   ```

5. **Build & Test:**
   ```bash
   npm run build
   npm test
   ```
