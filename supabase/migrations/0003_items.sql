-- =========================================================
-- LEVELS — items, inventory, and currency
-- Run in Supabase SQL Editor after 0002_daily_progress.sql
-- =========================================================

alter table public.progress
  add column if not exists gold int not null default 0;

create table if not exists public.user_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null,
  equipped boolean not null default false,
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.user_items enable row level security;

create policy "own user items" on public.user_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists user_items_user_equipped_idx
  on public.user_items (user_id, equipped);
