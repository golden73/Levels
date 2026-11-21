-- =========================================================
-- LEVELS — per-user daily AI usage cap
-- Run in Supabase SQL Editor after 0004_ai_insight_cache.sql
-- =========================================================

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  count int not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

-- Users can only read their own usage rows
create policy "read own ai usage" on public.ai_usage
  for select using (auth.uid() = user_id);

-- Atomic increment with daily limit check (used by ai-assistant edge function)
create or replace function public.ai_usage_check_and_increment(
  p_day date,
  p_limit int default 20
)
returns table(allowed boolean, current_count int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  if auth.uid() is null then
    return query select false, 0;
    return;
  end if;

  insert into public.ai_usage (user_id, day, count)
  values (auth.uid(), p_day, 1)
  on conflict (user_id, day) do update
    set count = public.ai_usage.count + 1
    where public.ai_usage.count < p_limit
  returning public.ai_usage.count into v_count;

  if v_count is null then
    select u.count into v_count
    from public.ai_usage u
    where u.user_id = auth.uid() and u.day = p_day;
    return query select false, coalesce(v_count, p_limit);
  else
    return query select true, v_count;
  end if;
end;
$$;

grant execute on function public.ai_usage_check_and_increment(date, int) to authenticated;
