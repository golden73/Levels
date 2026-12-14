-- =========================================================
-- LEVELS — launch hardening
-- Apply after 0009_exams.sql.
--
-- - Validates complete_daily_quest date against server time (±1 day)
-- - Makes progress/daily_progress client-writable only through RPCs
-- - Removes username->email lookup (email-only login)
-- - Adds minimal client error reporting table
-- =========================================================

-- 1. Daily quest RPC: trust server time window, not arbitrary client dates.
create or replace function public.complete_daily_quest(
  p_date date,
  p_mode text,
  p_pushups int default 0,
  p_situps int default 0,
  p_squats int default 0,
  p_steps int default 0,
  p_mask text default '1111'
)
returns table (
  applied boolean,
  already_completed boolean,
  exp_gained numeric,
  gold_gained int,
  daily_status text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_claimed int := 0;
  v_updated int := 0;
  v_pushups int;
  v_situps int;
  v_squats int;
  v_steps int;
  v_mask text;
  v_full boolean;
  v_exp numeric := 0;
  v_gold int := 0;
  v_status text;
  v_server_date date := (now() at time zone 'utc')::date;
begin
  if v_user_id is null then
    raise exception 'Not signed in';
  end if;
  if p_date is null then
    raise exception 'Date required';
  end if;
  -- Allow a ±1 day window so local-timezone clients around midnight are accepted,
  -- while rejecting arbitrary backfill/future claims.
  if p_date < (v_server_date - interval '1 day')::date
    or p_date > (v_server_date + interval '1 day')::date then
    raise exception 'Date is outside the allowed window';
  end if;
  if p_mode not in ('submit', 'skip', 'instant') then
    raise exception 'Invalid daily quest mode';
  end if;

  v_pushups := greatest(coalesce(p_pushups, 0), 0);
  v_situps := greatest(coalesce(p_situps, 0), 0);
  v_squats := greatest(coalesce(p_squats, 0), 0);
  v_steps := greatest(coalesce(p_steps, 0), 0);

  if p_mode = 'skip' then
    v_pushups := 0;
    v_situps := 0;
    v_squats := 0;
    v_steps := 0;
  elsif p_mode = 'instant' then
    -- Instant Dungeon Clear keeps 30% of the normal reps/steps.
    v_pushups := case
      when v_pushups > 0 then greatest(1, floor(v_pushups * 0.3)::int)
      else 0
    end;
    v_situps := case
      when v_situps > 0 then greatest(1, floor(v_situps * 0.3)::int)
      else 0
    end;
    v_squats := case
      when v_squats > 0 then greatest(1, floor(v_squats * 0.3)::int)
      else 0
    end;
    v_steps := case
      when v_steps > 0 then greatest(1, floor(v_steps * 0.3)::int)
      else 0
    end;
  end if;

  v_full := v_pushups > 0 and v_situps > 0 and v_squats > 0 and v_steps > 0;
  v_exp := (v_pushups + v_situps + v_squats)::numeric / 25
    + v_steps::numeric / 1600;
  v_gold := case
    when v_full and p_mode = 'instant' then floor(8 * 0.3)::int
    when v_full then 8
    else 0
  end;
  v_status := case
    when (v_pushups + v_situps + v_squats + v_steps) > 0 then 'completed'
    else 'skipped'
  end;
  v_mask := case
    when p_mode = 'submit' and p_mask ~ '^[01]{4}$' then p_mask
    else '1111'
  end;

  -- Claim the day. If another request already claimed it, this inserts nothing.
  insert into public.daily_progress (
    user_id, date, pushups, situps, squats, steps, intelligence, work
  ) values (
    v_user_id, p_date, v_pushups, v_situps, v_squats, v_steps, 0, 0
  )
  on conflict (user_id, date) do nothing;

  get diagnostics v_claimed = row_count;

  if v_claimed = 0 then
    select case
      when (d.pushups + d.situps + d.squats + d.steps) > 0 then 'completed'
      else 'skipped'
    end
    into v_status
    from public.daily_progress d
    where d.user_id = v_user_id
      and d.date = p_date;

    return query
      select false, true, 0::numeric, 0, coalesce(v_status, 'completed');
    return;
  end if;

  update public.progress
  set
    pushups = pushups + v_pushups,
    situps = situps + v_situps,
    squats = squats + v_squats,
    steps = steps + v_steps,
    gold = gold + v_gold,
    quest_mask = v_mask,
    last_reset = p_date
  where user_id = v_user_id;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    raise exception 'Progress row not found';
  end if;

  return query select true, false, v_exp, v_gold, v_status;
end;
$$;

comment on function public.complete_daily_quest(date, text, int, int, int, int, text)
  is 'Atomically claims one local day and awards daily quest progress/gold once. Rejects dates outside a server-time window.';

revoke all on function public.complete_daily_quest(date, text, int, int, int, int, text) from public;
grant execute on function public.complete_daily_quest(date, text, int, int, int, int, text) to authenticated;

-- 2. Progress/daily_progress: clients may read their own rows, but must not
--    write them directly. Writes happen through security-definer RPCs.
drop policy if exists "own progress" on public.progress;
create policy "own progress select" on public.progress
  for select using (auth.uid() = user_id);

drop policy if exists "own daily progress" on public.daily_progress;
create policy "own daily progress select" on public.daily_progress
  for select using (auth.uid() = user_id);

-- 3. Remove username->email lookup. Login is email-only.
revoke all on function public.get_email_by_username(text) from public;
revoke all on function public.get_email_by_username(text) from anon;
revoke all on function public.get_email_by_username(text) from authenticated;
drop function if exists public.get_email_by_username(text);

-- 4. Minimal client error reporting (no PII).
create table if not exists public.error_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  area text not null,
  message text not null,
  context jsonb not null default '{}'::jsonb
);

alter table public.error_events enable row level security;

create policy "own error events insert" on public.error_events
  for insert with check (auth.uid() = user_id);

-- No select/update/delete policy: clients can report errors but cannot read them.

create index if not exists error_events_user_created_idx
  on public.error_events (user_id, created_at desc);
