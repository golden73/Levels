-- =========================================================
-- LEVELS — daily progress history for stats/history charts
-- Run in Supabase SQL Editor after 0001_init.sql
-- =========================================================

create table public.daily_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null default current_date,
  pushups int not null default 0,
  situps int not null default 0,
  squats int not null default 0,
  run_m int not null default 0,
  intelligence int not null default 0,
  work int not null default 0,
  primary key (user_id, date)
);

alter table public.daily_progress enable row level security;

create policy "own daily progress" on public.daily_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index daily_progress_user_date_idx
  on public.daily_progress (user_id, date desc);
