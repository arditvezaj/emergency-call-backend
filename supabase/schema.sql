-- ============================================================
-- EmergencyCall Backend — Supabase Schema
-- Run this in: Supabase Dashboard → SQL Editor
-- For NEW projects. Existing projects: run the files in migrations/ instead.
-- ============================================================


-- ============================================================
-- 1. USERS TABLE
--    Stores both regular users and administration accounts.
--    Column names are camelCase to match the NestJS service queries.
-- ============================================================
create table if not exists public.users (
  id            uuid        primary key default gen_random_uuid(),
  email         text        not null unique,
  password      text        not null,
  role          text        not null default 'user'
                              check (role in ('user', 'center', 'admin')),
  "createdAt"   timestamptz not null default now(),

  -- User profile fields
  "fullName"              text,
  "phoneNumber"           text,
  "dateOfBirth"           text,
  height                  numeric,
  weight                  numeric,
  "photoUri"              text,
  "bloodType"             text,
  allergies               text[],
  conditions              text[],
  medications             text,

  -- Administration center fields
  "centerName"            text,
  "centerType"            text check (
                            "centerType" in (
                              'police', 'fire', 'medical',
                              'ambulance', 'rescue', 'other'
                            ) or "centerType" is null
                          ),
  "locationAddress"       text,
  latitude                numeric,
  longitude               numeric,
  "emergencyPhoneNumber"  text,
  "operatingHours"        text,
  "coverageArea"          text,
  description             text,
  "logoUri"               text,
  "isActive"              boolean
);


-- ============================================================
-- 2. REFRESH TOKENS TABLE
--    Stores rotating refresh tokens issued by AuthService.
--    Cascade-deletes when the linked user is deleted.
-- ============================================================
create table if not exists public.refresh_tokens (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  token       text        not null unique,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);


-- ============================================================
-- 3. REPORTS TABLE
--    Emergency reports submitted by logged-in users.
-- ============================================================
create table if not exists public.reports (
  id                uuid        primary key default gen_random_uuid(),
  "userId"          uuid        references public.users(id) on delete set null,
  "centerId"        uuid        references public.users(id) on delete set null,
  "emergencyType"   text        not null,
  latitude          numeric     not null,
  longitude         numeric     not null,
  "locationAddress" text        not null,
  details           text        not null,
  status            text        not null default 'Active'
                                  check (status in ('Active', 'In Progress', 'Resolved', 'Cancelled')),
  severity          text        not null default 'medium'
                                  check (severity in ('low', 'medium', 'high', 'critical')),
  "locationAccuracy" numeric,              -- radius of the GPS fix in meters
  note              text,
  "createdAt"       timestamptz not null default now(),
  "updatedAt"       timestamptz
);


-- ============================================================
-- 3b. REPORT EVENTS TABLE
--     Timeline of every report: used for audits and response times.
-- ============================================================
create table if not exists public.report_events (
  id           uuid        primary key default gen_random_uuid(),
  "reportId"   uuid        not null references public.reports(id) on delete cascade,
  "actorId"    uuid        references public.users(id) on delete set null,
  "centerId"   uuid        references public.users(id) on delete set null,
  type         text        not null,
  "fromStatus" text,
  "toStatus"   text,
  note         text,
  "createdAt"  timestamptz not null default now()
);

create index if not exists idx_report_events_report_id
  on public.report_events ("reportId", "createdAt");


-- ============================================================
-- 4. NOTIFICATIONS TABLE
--    centerId/center_id hold the recipient's user id (center, admin or the
--    person who sent the report).
--    Created by NestJS after each report insert; consumed by the
--    Next.js dashboard via Supabase Realtime (filter: center_id=eq.<id>).
--    Dual naming: camelCase for NestJS writes, snake_case for dashboard reads.
-- ============================================================
create table if not exists public.notifications (
  id          uuid        primary key default gen_random_uuid(),
  "centerId"  uuid        not null,
  center_id   text        not null,   -- same value; used by Realtime filter center_id=eq.<id>
  "reportId"  uuid        references public.reports(id) on delete cascade,
  report_id   text,                   -- same value; used by dashboard join
  title       text        not null,
  message     text        not null,
  "isRead"    boolean     not null default false,
  is_read     boolean     not null default false,
  "createdAt" timestamptz not null default now()
);

-- Required for Supabase Realtime to stream full row data on INSERT
alter table public.notifications replica identity full;

-- Add the table to the Realtime publication:
-- Supabase Dashboard → Database → Replication → supabase_realtime → add notifications


-- ============================================================
-- 5. CONTACTS TABLE
--    Emergency contacts belonging to a user.
-- ============================================================
create table if not exists public.contacts (
  id            uuid        primary key default gen_random_uuid(),
  "userId"      uuid        not null references public.users(id) on delete cascade,
  name          text        not null,
  "phoneNumber" text        not null,
  email         text,
  relationship  text,
  "createdAt"   timestamptz not null default now()
);


-- ============================================================
-- 5b. PUSH TOKENS TABLE
--     Phones that receive push notifications about their owner's reports.
-- ============================================================
create table if not exists public.push_tokens (
  token       text        primary key,   -- Expo push token of one phone
  "userId"    uuid        not null references public.users(id) on delete cascade,
  language    text        not null default 'sq' check (language in ('sq', 'en', 'sr')),
  "updatedAt" timestamptz not null default now()
);

create index if not exists idx_push_tokens_user_id
  on public.push_tokens ("userId");


-- ============================================================
-- 5. INDEXES
-- ============================================================
create index if not exists idx_users_email
  on public.users (email);

create index if not exists idx_users_role
  on public.users (role);

create index if not exists idx_refresh_tokens_token
  on public.refresh_tokens (token);

create index if not exists idx_refresh_tokens_user_id
  on public.refresh_tokens (user_id);

create index if not exists idx_reports_user_id
  on public.reports ("userId");

create index if not exists idx_reports_center_id
  on public.reports ("centerId");

create index if not exists idx_reports_created_at
  on public.reports ("createdAt" desc);

create index if not exists idx_contacts_user_id
  on public.contacts ("userId");

create index if not exists idx_notifications_center_id
  on public.notifications (center_id);

create index if not exists idx_notifications_created_at
  on public.notifications ("createdAt" desc);


-- ============================================================
-- 6. ROW LEVEL SECURITY
--    Not enabled here because the dashboard still reads these tables
--    directly with the public key. Until migrations/003_lock_down.sql has been
--    run, anyone with that key can read and change ALL data.
-- ============================================================
