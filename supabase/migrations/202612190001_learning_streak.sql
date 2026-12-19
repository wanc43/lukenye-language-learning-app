-- Learner streaks derived from server-recorded exercise attempts.
-- V1 uses the Bakenye home-market calendar (Africa/Kampala). No device clock
-- or client-supplied activity date is trusted. Diaspora-specific timezone
-- preferences can be introduced later without changing attempt history.

begin;

create or replace function public.get_my_learning_streak()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := (now() at time zone 'Africa/Kampala')::date;
  v_last_active date;
  v_current_streak integer := 0;
  v_longest_streak integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  with activity_days as (
    select distinct (a.submitted_at at time zone 'Africa/Kampala')::date as activity_date
    from public.learning_attempts a
    where a.user_id = v_user_id
  ),
  numbered_days as (
    select
      activity_date,
      activity_date - row_number() over (order by activity_date)::integer as streak_group
    from activity_days
  ),
  streak_groups as (
    select streak_group, count(*)::integer as streak_length
    from numbered_days
    group by streak_group
  ),
  latest_activity as (
    select max(activity_date) as last_active
    from activity_days
  ),
  latest_group as (
    select streak_group
    from numbered_days
    order by activity_date desc
    limit 1
  )
  select
    coalesce((select max(streak_length) from streak_groups), 0),
    coalesce((
      select sg.streak_length
      from streak_groups sg
      where sg.streak_group = (select streak_group from latest_group)
    ), 0),
    (select last_active from latest_activity)
  into v_longest_streak, v_current_streak, v_last_active;

  if v_last_active is null or v_last_active < v_today - 1 then
    v_current_streak := 0;
  end if;

  return jsonb_build_object(
    'current_streak', v_current_streak,
    'longest_streak', v_longest_streak,
    'active_today', coalesce(v_last_active = v_today, false),
    'last_active_date', v_last_active
  );
end;
$$;

revoke all on function public.get_my_learning_streak() from public, anon;
grant execute on function public.get_my_learning_streak() to authenticated;

commit;
