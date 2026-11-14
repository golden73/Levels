-- =========================================================
-- LEVELS — Supabase schema (run once in SQL Editor)
-- =========================================================

-- 1. PROFILES ------------------------------------------------
-- Extra user data lives here; credentials are managed by auth.users.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null,
  created_at timestamptz default now()
);

-- Auto-create a profile on signup (username passed via signup metadata)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'username', 'Player'))
  on conflict (id) do nothing;

  insert into public.progress (user_id, last_reset)
  values (new.id, current_date)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. PROGRESS ------------------------------------------------
create table public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  pushups int not null default 0,
  situps int not null default 0,
  squats int not null default 0,
  run_m int not null default 0,          -- running distance in meters
  intelligence int not null default 0,
  work int not null default 0,
  quest_mask text not null default '0000',
  last_reset date not null default current_date
);

-- 3. ROW LEVEL SECURITY --------------------------------------
alter table public.profiles enable row level security;
alter table public.progress enable row level security;

create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "own progress" on public.progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. XP / LEVEL MATH (single source of truth) ----------------
-- 25 reps = 1 EXP | 1600 m run = 1 EXP | intelligence x2 | work x1
-- Hard levels: level 1 and every 10th level require double XP.
create or replace function public.get_level(p_user_id uuid)
returns table (
  level int,
  exp_within_level numeric,
  exp_needed_to_clear_level numeric,
  xp_percent numeric
)
language sql
security definer set search_path = public
stable
as $$
  with stats as (
    select
      (pushups + situps + squats)::numeric / 25
        + run_m::numeric / 1600
        + intelligence * 2
        + work as total_exp
    from progress where user_id = p_user_id
  ),
  ladder as (
    select
      gs.lvl,
      -- XP needed to clear this level: hard levels (lvl 1 and every 10th) cost double
      (case when gs.lvl = 1 or gs.lvl % 10 = 0 then 2 else 1 end)
        * (gs.lvl + 1) * 10 as xp_for_level,
      sum((case when gs.lvl = 1 or gs.lvl % 10 = 0 then 2 else 1 end)
        * (gs.lvl + 1) * 10) over (order by gs.lvl) as cumulative
    from generate_series(0, 1000) as gs(lvl)
  ),
  current_level as (
    select min(lvl) as lvl
    from ladder l, stats s
    where l.cumulative > s.total_exp
  )
  select
    c.lvl,
    s.total_exp - coalesce(prev.cumulative, 0),
    cur.xp_for_level,
    round(least((s.total_exp - coalesce(prev.cumulative, 0)) / cur.xp_for_level * 100, 100), 1)
  from stats s
  cross join current_level c
  join ladder cur on cur.lvl = c.lvl
  left join ladder prev on prev.lvl = c.lvl - 1;
$$;
