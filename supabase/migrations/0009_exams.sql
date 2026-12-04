-- =========================================================
-- LEVELS — school exams feed the INT stat
-- Apply in Supabase SQL Editor after 0008_daily_quest_lock.sql.
--
-- INT is no longer earned from daily progress. It comes exclusively from
-- exam results. A NULL score means the exam is still planned/upcoming.
-- Score thresholds are applied in the app (10 exam EXP = 1 INT level).
-- =========================================================

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  subject text,
  exam_date date not null,
  score int check (score is null or (score >= 0 and score <= 100)),
  created_at timestamptz not null default now()
);

alter table public.exams enable row level security;

create policy "own exams" on public.exams
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists exams_user_date_idx
  on public.exams (user_id, exam_date desc);
