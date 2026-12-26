-- ============================================================================
-- EduCRM — DPDP Act Compliant Omnichannel Admissions Schema (Supabase / PG15+)
-- NOVA '26 AI Hackathon | TAWG Creatology Pvt. Ltd. Case
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
do $$ begin
  create type user_role as enum ('counsellor', 'team_lead', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type device_status as enum ('active', 'pending', 'revoked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type pipeline_stage as enum (
    'new_lead',
    'contacted',
    'counselling_done',
    'application',
    'enrolled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type interaction_channel as enum (
    'call',
    'whatsapp',
    'sms',
    'email',
    'web_chat',
    'video',
    'walk_in'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type interaction_direction as enum ('inbound', 'outbound');
exception when duplicate_object then null; end $$;

do $$ begin
  create type lead_intent as enum ('hot', 'warm', 'cold');
exception when duplicate_object then null; end $$;

do $$ begin
  create type audit_severity as enum ('info', 'warning', 'critical');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 1. USERS (Role-Based Access: Counsellor, Team Lead, Manager/Admin)
-- ----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique, -- maps to auth.users(id) when Supabase Auth is active
  email text unique not null,
  full_name text not null,
  role user_role not null default 'counsellor',
  team_name text not null default 'Admissions Pod A',
  campus text not null default 'Bengaluru HQ',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. REGISTERED DEVICES (Zero-Trust Hardware / Office IP Binding)
-- ----------------------------------------------------------------------------
create table if not exists public.registered_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade not null,
  device_label text not null,
  device_token_hash text not null unique, -- SHA-256 hash of issued token
  token_prefix text not null,             -- Non-sensitive prefix for UI display
  office_ip_cidr cidr not null,           -- Allowed office static IP / CIDR
  os_browser text not null default 'Unknown',
  status device_status not null default 'pending',
  approved_by uuid references public.users(id),
  last_seen_ip inet,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_registered_devices_user on public.registered_devices(user_id);
create index if not exists idx_registered_devices_status on public.registered_devices(status);

-- ----------------------------------------------------------------------------
-- 3. STUDENTS (Raw PII stored server-side only; client API returns masked DTOs)
-- ----------------------------------------------------------------------------
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  lead_code text unique not null,          -- e.g. EDU-2026-101
  full_name text not null,
  phone_raw text not null,                 -- NEVER exposed to client responses
  email_raw text not null,                 -- NEVER exposed to client responses
  city text not null,
  state text not null,
  program_interest text not null,
  campus_preference text not null default 'Bengaluru',
  source_channel interaction_channel not null default 'web_chat',
  stage pipeline_stage not null default 'new_lead',
  intent lead_intent not null default 'warm',
  intent_score integer not null default 60 check (intent_score between 0 and 100),
  assigned_to uuid references public.users(id) on delete set null,
  team_name text not null default 'Admissions Pod A',
  budget_band text,
  exam_score text,
  counselor_notes text,
  -- DPDP Act Section 6 Consent Metadata
  dpdp_consent_granted boolean not null default true,
  dpdp_consent_timestamp timestamptz not null default now(),
  dpdp_consent_version text not null default 'v2.1-2026',
  dpdp_purpose text not null default 'Higher education admissions counselling and application updates',
  last_interaction_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_students_stage on public.students(stage);
create index if not exists idx_students_assigned on public.students(assigned_to);
create index if not exists idx_students_team on public.students(team_name);
create index if not exists idx_students_last_interaction on public.students(last_interaction_at desc);

-- Masked projection view for defense-in-depth (never leaks raw phone/email)
create or replace view public.students_masked as
select
  id,
  lead_code,
  full_name,
  case
    when length(regexp_replace(phone_raw, '[^0-9]', '', 'g')) >= 10 then
      '+91 ' || substring(right(regexp_replace(phone_raw, '[^0-9]', '', 'g'), 10) from 1 for 2)
      || '*** **' || right(regexp_replace(phone_raw, '[^0-9]', '', 'g'), 3)
    else '+91 ***** ***00'
  end as phone_masked,
  left(split_part(email_raw, '@', 1), 1) || '****@' || split_part(email_raw, '@', 2) as email_masked,
  city,
  state,
  program_interest,
  campus_preference,
  source_channel,
  stage,
  intent,
  intent_score,
  assigned_to,
  team_name,
  budget_band,
  exam_score,
  counselor_notes,
  dpdp_consent_granted,
  dpdp_consent_timestamp,
  dpdp_consent_version,
  dpdp_purpose,
  last_interaction_at,
  created_at,
  updated_at
from public.students;

-- ----------------------------------------------------------------------------
-- 4. INTERACTIONS (Unified 7-Channel Chronological Timeline)
-- ----------------------------------------------------------------------------
create table if not exists public.interactions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete cascade not null,
  channel interaction_channel not null,
  direction interaction_direction not null default 'inbound',
  actor_name text not null,
  actor_user_id uuid references public.users(id) on delete set null,
  summary text not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_interactions_student_time
  on public.interactions(student_id, created_at desc);
create index if not exists idx_interactions_channel on public.interactions(channel);

-- ----------------------------------------------------------------------------
-- 5. AUDIT LOGS (Append-Only Immutable Compliance Ledger)
-- ----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.users(id) on delete set null,
  actor_email text not null,
  actor_role user_role not null,
  action text not null,               -- PROFILE_VIEW, BLOCKED_EXPORT, BLOCKED_ACCESS, OUTBOUND_ACTION, DEVICE_APPROVED, etc.
  resource_type text not null,        -- student, export, device, timeline, auth, sentinel
  resource_id text,
  ip_address text not null,
  device_token_prefix text,
  outcome text not null check (outcome in ('allowed', 'blocked')),
  severity audit_severity not null default 'info',
  details jsonb not null default '{}'::jsonb,
  prev_hash text,                     -- Tamper-evident hash chain link
  entry_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);
create index if not exists idx_audit_logs_actor on public.audit_logs(actor_email, created_at desc);
create index if not exists idx_audit_logs_outcome on public.audit_logs(outcome, severity);

-- Enforce strict immutability: nobody may UPDATE or DELETE audit_logs
create or replace function public.prevent_audit_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'audit_logs is append-only (DPDP Act immutability guarantee)';
end;
$$;

drop trigger if exists trg_audit_logs_no_update on public.audit_logs;
create trigger trg_audit_logs_no_update
  before update on public.audit_logs
  for each row execute function public.prevent_audit_mutation();

drop trigger if exists trg_audit_logs_no_delete on public.audit_logs;
create trigger trg_audit_logs_no_delete
  before delete on public.audit_logs
  for each row execute function public.prevent_audit_mutation();

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.registered_devices enable row level security;
alter table public.students enable row level security;
alter table public.interactions enable row level security;
alter table public.audit_logs enable row level security;

-- Helper functions reading the current authenticated user's profile
create or replace function public.current_app_user_id()
returns uuid language sql stable security definer as $$
  select id from public.users where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.current_app_role()
returns user_role language sql stable security definer as $$
  select role from public.users where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.current_app_team()
returns text language sql stable security definer as $$
  select team_name from public.users where auth_user_id = auth.uid() limit 1;
$$;

-- USERS policies
create policy users_read_self_or_lead on public.users
  for select using (
    auth_user_id = auth.uid()
    or public.current_app_role() in ('team_lead', 'admin')
  );

-- REGISTERED DEVICES policies
create policy devices_read_own_or_admin on public.registered_devices
  for select using (
    user_id = public.current_app_user_id()
    or public.current_app_role() = 'admin'
  );

create policy devices_manage_admin on public.registered_devices
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- STUDENTS policies
-- NOTE: Production client queries MUST hit Next.js API routes (using service_role)
-- which enforce IP + device token checks AND return masked DTOs only.
create policy students_select_by_role on public.students
  for select using (
    public.current_app_role() = 'admin'
    or (public.current_app_role() = 'team_lead' and team_name = public.current_app_team())
    or assigned_to = public.current_app_user_id()
  );

create policy students_update_by_role on public.students
  for update using (
    public.current_app_role() = 'admin'
    or (public.current_app_role() = 'team_lead' and team_name = public.current_app_team())
    or assigned_to = public.current_app_user_id()
  );

-- INTERACTIONS policies
create policy interactions_select_scoped on public.interactions
  for select using (
    exists (
      select 1 from public.students s
      where s.id = interactions.student_id
        and (
          public.current_app_role() = 'admin'
          or (public.current_app_role() = 'team_lead' and s.team_name = public.current_app_team())
          or s.assigned_to = public.current_app_user_id()
        )
    )
  );

create policy interactions_insert_scoped on public.interactions
  for insert with check (
    exists (
      select 1 from public.students s
      where s.id = interactions.student_id
        and (
          public.current_app_role() = 'admin'
          or (public.current_app_role() = 'team_lead' and s.team_name = public.current_app_team())
          or s.assigned_to = public.current_app_user_id()
        )
    )
  );

-- AUDIT LOGS policies (append-only; read restricted to team_lead/admin)
create policy audit_read_lead_admin on public.audit_logs
  for select using (public.current_app_role() in ('team_lead', 'admin'));

create policy audit_insert_authenticated on public.audit_logs
  for insert with check (auth.uid() is not null);
