-- Closes direct access to the database with the public key.
--
-- DO NOT RUN until BOTH are done, or things will break:
--   1. SUPABASE_SERVICE_ROLE_KEY in the backend .env is a SECRET key
--      (sb_secret_... or the legacy service_role JWT), not sb_publishable_...
--   2. The dashboard uses the NestJS API instead of reading tables directly.
begin;

alter table public.users          enable row level security;
alter table public.refresh_tokens enable row level security;
alter table public.reports        enable row level security;
alter table public.report_events  enable row level security;
alter table public.contacts       enable row level security;
alter table public.notifications  enable row level security;

-- Policies left over from an earlier setup would keep tables readable
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('users', 'refresh_tokens', 'reports',
                        'report_events', 'contacts', 'notifications')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

revoke all on public.users, public.refresh_tokens, public.reports,
              public.report_events, public.contacts, public.notifications
  from anon, authenticated;

-- Created by 004, which may not have been run yet
do $$
begin
  if to_regclass('public.push_tokens') is not null then
    alter table public.push_tokens enable row level security;
    revoke all on public.push_tokens from anon, authenticated;
  end if;
end $$;

commit;
