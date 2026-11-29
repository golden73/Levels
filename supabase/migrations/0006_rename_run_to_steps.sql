-- =========================================================
-- LEVELS — rename the run quest to steps.
-- Existing numeric values are preserved; only the name changes.
-- Apply in Supabase SQL Editor after 0005_ai_usage.sql.
-- =========================================================

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'progress'
      and column_name = 'run_m'
  ) then
    alter table public.progress rename column run_m to steps;
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'daily_progress'
      and column_name = 'run_m'
  ) then
    alter table public.daily_progress rename column run_m to steps;
  end if;
end $$;

comment on column public.progress.steps is 'Steps completed; 1,600 steps = 1 EXP';
comment on column public.daily_progress.steps is 'Steps completed that day';

-- get_level() stores the old column name in its SQL body, so recreate it.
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
        + steps::numeric / 1600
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
