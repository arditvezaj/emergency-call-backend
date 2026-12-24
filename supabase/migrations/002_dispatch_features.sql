-- Severity, GPS accuracy, cancelled reports and the report timeline.
-- Only adds things, so it is safe to run while the old API is live, and safe to
-- run twice.
begin;

alter table public.reports
  add column if not exists severity text not null default 'medium'
    check (severity in ('low', 'medium', 'high', 'critical')),
  add column if not exists "locationAccuracy" numeric;

alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports add constraint reports_status_check
  check (status in ('Active', 'In Progress', 'Resolved', 'Cancelled'));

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

commit;

-- Make the API see the new columns immediately
notify pgrst, 'reload schema';
