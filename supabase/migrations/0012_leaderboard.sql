-- =========================================================
-- LEVELS — Leaderboard (all-time)
-- Apply after 0011_m2_rest_days.sql.
--
-- Exposes only public-safe fields (username, level, total EXP, rank).
-- Uses SECURITY DEFINER because profiles/progress are owner-readable only.
-- =========================================================

create or replace function public.get_leaderboard(p_limit int default 50)
returns table (
  rank int,
  username text,
  level int,
  total_exp numeric,
  is_me boolean
)
language sql
security definer
set search_path = public
stable
as $$
  with base as (
    select
      p.id as user_id,
      p.username,
      ((pr.pushups + pr.situps + pr.squats)::numeric / 25
        + pr.steps::numeric / 1600
        + pr.intelligence * 2
        + pr.work) as total_exp
    from public.profiles p
    join public.progress pr on pr.user_id = p.id
  ),
  leveled as (
    select
      b.user_id,
      b.username,
      coalesce(gl.level, 0) as level,
      round(b.total_exp::numeric, 1) as total_exp
    from base b
    left join lateral (
      select g.level
      from public.get_level(b.user_id) as g
      limit 1
    ) gl on true
  ),
  ranked as (
    select
      dense_rank() over (
        order by l.level desc, l.total_exp desc, l.username asc
      )::int as rank,
      l.username,
      l.level,
      l.total_exp,
      (l.user_id = auth.uid()) as is_me
    from leveled l
  )
  select
    r.rank,
    r.username,
    r.level,
    r.total_exp,
    r.is_me
  from ranked r
  where r.rank <= greatest(1, least(coalesce(p_limit, 50), 100))
     or r.is_me
  order by r.rank asc, r.username asc;
$$;

comment on function public.get_leaderboard(int)
  is 'Returns all-time leaderboard rows (top N + current user) with public-safe fields only.';

revoke all on function public.get_leaderboard(int) from public;
grant execute on function public.get_leaderboard(int) to authenticated;
