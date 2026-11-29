-- =========================================================
-- LEVELS — allow login by username.
-- Supabase Auth signs in by email only, so this resolves a
-- username to its linked auth email without exposing profiles.
-- Apply in Supabase SQL Editor after 0006.
-- =========================================================

create or replace function public.get_email_by_username(p_username text)
returns text
language sql
security definer
set search_path = public
stable
strict
as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(p.username) = lower(btrim(p_username))
  order by (p.username = btrim(p_username)) desc
  limit 1;
$$;

revoke all on function public.get_email_by_username(text) from public;
grant execute on function public.get_email_by_username(text) to anon, authenticated;
