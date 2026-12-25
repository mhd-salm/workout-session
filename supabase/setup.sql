-- Run once in the Supabase SQL editor. One row per person, which only they can see or change.
create table if not exists public.gym_logs (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.gym_logs enable row level security;

revoke all on public.gym_logs from anon;
grant select, insert, update, delete on public.gym_logs to authenticated;

drop policy if exists "Only my own log" on public.gym_logs;
create policy "Only my own log" on public.gym_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
