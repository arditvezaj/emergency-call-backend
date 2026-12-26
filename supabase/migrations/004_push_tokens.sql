-- Phones that receive push notifications about their owner's reports.
-- Only adds things: safe to run before or after 003, and safe to run twice.
begin;

create table if not exists public.push_tokens (
  token       text        primary key,   -- Expo push token of one phone
  "userId"    uuid        not null references public.users(id) on delete cascade,
  language    text        not null default 'sq' check (language in ('sq', 'en', 'sr')),
  "updatedAt" timestamptz not null default now()
);

create index if not exists idx_push_tokens_user_id
  on public.push_tokens ("userId");

-- If 003_lock_down.sql has been run, close the new table as well. If not, 003
-- closes it later.
do $$
begin
  if (select relrowsecurity from pg_class where oid = 'public.users'::regclass) then
    alter table public.push_tokens enable row level security;
    revoke all on public.push_tokens from anon, authenticated;
  end if;
end $$;

commit;

-- Make the API see the new table immediately
notify pgrst, 'reload schema';
