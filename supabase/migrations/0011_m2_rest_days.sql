-- =========================================================
-- LEVELS — Milestone 2: fixed weekend rhythm + shop RPC
-- Apply after 0010_launch_hardening.sql.
--
-- - Saturday: all submitted quest values halve (nearest whole, min 1),
--   and gold is halved. Streak still counts when the day is completed.
-- - Sunday: full rest. No row is claimed, no EXP/gold is awarded, and the
--   streak/WILL history is untouched.
-- - buy_item(): progress is read-only to clients since 0010, so gold spends
--   must happen through a security-definer RPC.
-- =========================================================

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
  v_iso_day int;
  v_day_multiplier numeric := 1;
begin
  if v_user_id is null then
    raise exception 'Not signed in';
  end if;
  if p_date is null then
    raise exception 'Date required';
  end if;
  -- Allow a ±1 day window so local-timezone clients around midnight are accepted.
  if p_date < (v_server_date - interval '1 day')::date
    or p_date > (v_server_date + interval '1 day')::date then
    raise exception 'Date is outside the allowed window';
  end if;
  if p_mode not in ('submit', 'skip', 'instant') then
    raise exception 'Invalid daily quest mode';
  end if;

  -- ISO day of week: 1 = Monday ... 6 = Saturday, 7 = Sunday.
  v_iso_day := extract(isodow from p_date)::int;

  -- Sunday is full rest: never claim a row and never award anything.
  if v_iso_day = 7 then
    return query select false, true, 0::numeric, 0, 'skipped';
    return;
  end if;

  v_day_multiplier := case when v_iso_day = 6 then 0.5 else 1 end;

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

  -- Saturday values halve after any mode scaling: nearest whole, minimum 1.
  if v_day_multiplier < 1 then
    v_pushups := case
      when v_pushups > 0 then greatest(1, round(v_pushups * v_day_multiplier)::int)
      else 0
    end;
    v_situps := case
      when v_situps > 0 then greatest(1, round(v_situps * v_day_multiplier)::int)
      else 0
    end;
    v_squats := case
      when v_squats > 0 then greatest(1, round(v_squats * v_day_multiplier)::int)
      else 0
    end;
    v_steps := case
      when v_steps > 0 then greatest(1, round(v_steps * v_day_multiplier)::int)
      else 0
    end;
  end if;

  v_full := v_pushups > 0 and v_situps > 0 and v_squats > 0 and v_steps > 0;
  v_exp := (v_pushups + v_situps + v_squats)::numeric / 25
    + v_steps::numeric / 1600;
  v_gold := case
    when not v_full then 0
    when p_mode = 'instant' then
      floor(8 * 0.3 * v_day_multiplier)::int
    else floor(8 * v_day_multiplier)::int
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
  is 'Atomically claims one local day. Saturday halves values/gold; Sunday is full rest.';

revoke all on function public.complete_daily_quest(date, text, int, int, int, int, text) from public;
grant execute on function public.complete_daily_quest(date, text, int, int, int, int, text) to authenticated;

-- Atomic shop purchase: the client can no longer write progress.gold directly.
create or replace function public.buy_item(p_item_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cost int;
  v_inserted int;
  v_updated int;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  v_cost := case p_item_id
    when 'shadow-rest-pass' then 200
    when 'instant-dungeon-clear' then 350
    else -1
  end;
  if v_cost < 0 then
    raise exception 'Unknown item';
  end if;

  -- Claim ownership first so a concurrent buy cannot deduct gold twice.
  insert into public.user_items (user_id, item_id, equipped)
  values (auth.uid(), p_item_id, false)
  on conflict (user_id, item_id) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    raise exception 'Item already owned';
  end if;

  update public.progress
  set gold = gold - v_cost
  where user_id = auth.uid() and gold >= v_cost;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    -- Raising rolls back the whole RPC, including the ownership claim insert.
    raise exception 'Not enough gold';
  end if;

  return true;
end;
$$;

comment on function public.buy_item(text)
  is 'Atomically spends gold and grants a shop item using server-side prices.';

revoke all on function public.buy_item(text) from public;
grant execute on function public.buy_item(text) to authenticated;
