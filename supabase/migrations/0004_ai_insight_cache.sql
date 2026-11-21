-- =========================================================
-- LEVELS — server-side cache for daily AI insights
-- Run in Supabase SQL Editor after 0003_items.sql
-- =========================================================

create table if not exists public.ai_insight_cache (
  user_id uuid not null references auth.users (id) on delete cascade,
  cache_date date not null default current_date,
  kind text not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, cache_date, kind)
);

alter table public.ai_insight_cache enable row level security;

create policy "own ai insight cache" on public.ai_insight_cache
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
