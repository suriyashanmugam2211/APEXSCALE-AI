-- ApexScale AI — Complete Multi-Tenant PostgreSQL Schema (Supabase + pgvector)
-- Target project: https://mrpzuivhcjypaljcchxk.supabase.co

create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text not null,
  phone text,
  role text not null default 'owner' check (role in ('owner', 'staff', 'customer')),
  avatar_url text,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'ta', 'tanglish', 'hi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. businesses
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  category text not null default 'salon',
  description text,
  address text,
  phone text,
  email text,
  timezone text not null default 'Asia/Kolkata',
  currency text not null default 'INR',
  preferred_language text not null default 'en',
  onboarding_completed boolean not null default false,
  ai_receptionist_name text not null default 'Ava',
  ai_greeting text not null default 'Vanakkam! Welcome to our studio. I am Ava, your AI receptionist. How can I help you today?',
  ai_tone text not null default 'warm_professional',
  ai_voice text not null default 'meera',
  ai_capabilities jsonb not null default '{"booking": true, "leads": true, "knowledge": true, "handover": true}'::jsonb,
  holidays jsonb not null default '[]'::jsonb,
  break_periods jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_businesses_owner on public.businesses(owner_id);

-- 3. business_members
create table if not exists public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'staff', 'customer')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (business_id, profile_id)
);

-- 4. business_staff
create table if not exists public.business_staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  role_title text not null,
  phone text,
  email text,
  specialties text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_staff_business on public.business_staff(business_id);

-- 5. business_services
create table if not exists public.business_services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  category text not null default 'General',
  description text,
  price numeric(10,2) not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes >= 5 and duration_minutes <= 480),
  available boolean not null default true,
  assigned_staff_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_services_business on public.business_services(business_id);

-- 6. business_hours
create table if not exists public.business_hours (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  day_of_week integer not null check (day_of_week between 0 and 6),
  is_open boolean not null default true,
  open_time time,
  close_time time,
  unique (business_id, day_of_week)
);

-- 7. knowledge_documents
create table if not exists public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  doc_type text not null check (doc_type in ('faq', 'policy', 'pdf', 'txt', 'docx', 'csv', 'service_info')),
  source_filename text,
  raw_content text not null,
  chunk_count integer not null default 0,
  status text not null default 'indexed' check (status in ('processing', 'indexed', 'failed')),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_docs_business on public.knowledge_documents(business_id);

-- 8. knowledge_chunks (with pgvector)
create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  embedding vector(768),
  created_at timestamptz not null default now()
);
create index if not exists idx_chunks_business on public.knowledge_chunks(business_id);

-- 9. customers
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  preferred_language text default 'en',
  notes text,
  consent_marketing boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_customers_business on public.customers(business_id);

-- 10. conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null default 'Guest Customer',
  customer_phone text,
  channel text not null default 'web_chat' check (channel in ('web_chat', 'voice', 'whatsapp', 'website')),
  detected_language text default 'en',
  status text not null default 'ai_active' check (status in ('ai_active', 'human_required', 'human_active', 'resolved')),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_conversations_business on public.conversations(business_id);

-- 11. messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer', 'ai', 'staff', 'system')),
  content text not null,
  language text,
  agent_used text,
  tool_calls jsonb default '[]'::jsonb,
  sources jsonb default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_conversation on public.messages(conversation_id);

-- 12. leads
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  conversation_id uuid references public.conversations(id) on delete set null,
  customer_name text not null,
  phone text,
  email text,
  enquiry text not null,
  interested_service text,
  source text not null default 'ai_receptionist' check (source in ('ai_receptionist', 'website', 'manual', 'whatsapp')),
  status text not null default 'New' check (status in ('New', 'Contacted', 'Interested', 'Follow-up Required', 'Converted', 'Not Interested')),
  priority_score integer not null default 50 check (priority_score between 0 and 100),
  score_explanation text,
  next_followup_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_leads_business on public.leads(business_id);

-- 13. appointments (prevents double-booking for same staff + overlapping active time)
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  service_id uuid references public.business_services(id) on delete set null,
  staff_id uuid references public.business_staff(id) on delete set null,
  booking_ref text not null unique,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  service_name text not null,
  staff_name text,
  price numeric(10,2) not null default 0,
  start_time timestamptz not null,
  end_time timestamptz not null,
  duration_minutes integer not null check (duration_minutes >= 5),
  status text not null default 'Confirmed' check (status in ('Requested', 'Confirmed', 'Completed', 'Cancelled', 'No-show')),
  source text not null default 'ai_receptionist',
  notes text,
  calendar_sync_status text not null default 'internal_only' check (calendar_sync_status in ('internal_only', 'synced', 'simulated', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index if not exists idx_appointments_business_time on public.appointments(business_id, start_time);

-- 14. followups
create table if not exists public.followups (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  title text not null,
  due_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'completed', 'cancelled')),
  outcome text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 15. automation_workflows
create table if not exists public.automation_workflows (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  workflow_type text not null check (workflow_type in ('new_lead', 'appointment', 'followup', 'human_handover')),
  trigger_description text not null,
  conditions text not null,
  action_description text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 16. workflow_executions
create table if not exists public.workflow_executions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  workflow_id uuid references public.automation_workflows(id) on delete set null,
  workflow_name text not null,
  trigger_event text not null,
  status text not null check (status in ('success', 'failed', 'skipped')),
  details text,
  created_at timestamptz not null default now()
);

-- 17. content_drafts
create table if not exists public.content_drafts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  content_type text not null,
  platform text not null,
  language text not null,
  tone text not null,
  body text not null,
  hashtags text[] not null default '{}',
  call_to_action text,
  status text not null default 'draft' check (status in ('draft', 'ready', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 18. roi_scenarios
create table if not exists public.roi_scenarios (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  inputs jsonb not null,
  outputs jsonb not null,
  created_at timestamptz not null default now()
);

-- 19. integrations
create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  provider text not null check (provider in ('supabase', 'gemini', 'sarvam', 'google_calendar', 'whatsapp', 'email')),
  status text not null default 'disconnected' check (status in ('connected', 'disconnected', 'demo_mode', 'error')),
  config_meta jsonb not null default '{}'::jsonb,
  last_checked_at timestamptz,
  unique (business_id, provider)
);

-- 20. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null check (category in ('lead', 'appointment', 'handover', 'followup', 'system')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 21. audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS) on all tenant tables
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.business_staff enable row level security;
alter table public.business_services enable row level security;
alter table public.business_hours enable row level security;
alter table public.knowledge_documents enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.customers enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.leads enable row level security;
alter table public.appointments enable row level security;
alter table public.followups enable row level security;
alter table public.automation_workflows enable row level security;
alter table public.workflow_executions enable row level security;
alter table public.content_drafts enable row level security;
alter table public.roi_scenarios enable row level security;
alter table public.integrations enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Helper function for tenant isolation
create or replace function public.is_business_member(target_business_id uuid)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.business_members
    where business_id = target_business_id
      and profile_id = auth.uid()
      and active = true
  );
$$;

-- RLS policies (strict per-business tenant isolation)
create policy "profiles_self" on public.profiles for all using (id = auth.uid());
create policy "businesses_member_read" on public.businesses for select using (public.is_business_member(id));
create policy "businesses_owner_write" on public.businesses for all using (owner_id = auth.uid());
create policy "services_member_rw" on public.business_services for all using (public.is_business_member(business_id));
create policy "staff_member_rw" on public.business_staff for all using (public.is_business_member(business_id));
create policy "hours_member_rw" on public.business_hours for all using (public.is_business_member(business_id));
create policy "docs_member_rw" on public.knowledge_documents for all using (public.is_business_member(business_id));
create policy "chunks_member_rw" on public.knowledge_chunks for all using (public.is_business_member(business_id));
create policy "customers_member_rw" on public.customers for all using (public.is_business_member(business_id));
create policy "conversations_member_rw" on public.conversations for all using (public.is_business_member(business_id));
create policy "messages_member_rw" on public.messages for all using (public.is_business_member(business_id));
create policy "leads_member_rw" on public.leads for all using (public.is_business_member(business_id));
create policy "appointments_member_rw" on public.appointments for all using (public.is_business_member(business_id));
create policy "followups_member_rw" on public.followups for all using (public.is_business_member(business_id));
create policy "workflows_member_rw" on public.automation_workflows for all using (public.is_business_member(business_id));
create policy "workflow_exec_member_rw" on public.workflow_executions for all using (public.is_business_member(business_id));
create policy "content_member_rw" on public.content_drafts for all using (public.is_business_member(business_id));
create policy "roi_member_rw" on public.roi_scenarios for all using (public.is_business_member(business_id));
create policy "integrations_member_rw" on public.integrations for all using (public.is_business_member(business_id));
create policy "notifications_member_rw" on public.notifications for all using (public.is_business_member(business_id));
create policy "audit_member_read" on public.audit_logs for select using (public.is_business_member(business_id));
