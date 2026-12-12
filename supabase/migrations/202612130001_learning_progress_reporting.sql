-- Privacy-preserving aggregate reporting for learning editors.
-- No learner identifiers, names, emails, or individual attempt rows are returned.
-- Metrics are suppressed for cohorts smaller than five learners.

begin;

create or replace function bakenye_learning_private.get_learning_course_reports()
returns table (
  course_id uuid,
  course_title text,
  learners_started bigint,
  learners_completed_all bigint,
  total_attempts bigint,
  average_best_score numeric,
  total_xp_awarded bigint,
  privacy_suppressed boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_learning_editor() then
    raise exception 'Learning editor access required' using errcode = '42501';
  end if;

  return query
  with published_courses as (
    select c.id, c.title
    from public.learning_courses c
    where c.status = 'published'
  ),
  published_lessons as (
    select l.id, l.course_id
    from public.learning_lessons l
    join published_courses c on c.id = l.course_id
    where l.status = 'published'
  ),
  lesson_totals as (
    select pl.course_id, count(*)::bigint as lesson_count
    from published_lessons pl
    group by pl.course_id
  ),
  learner_progress as (
    select
      pl.course_id,
      p.user_id,
      count(*) filter (where p.completed_at is not null)::bigint as completed_lessons,
      sum(p.attempts_count)::bigint as attempts,
      avg(p.best_score)::numeric as average_best_score,
      sum(p.xp_earned)::bigint as xp
    from published_lessons pl
    join public.learning_progress p on p.lesson_id = pl.id
    group by pl.course_id, p.user_id
  ),
  course_metrics as (
    select
      c.id as course_id,
      c.title as course_title,
      count(lp.user_id)::bigint as learner_count,
      count(lp.user_id) filter (
        where lt.lesson_count > 0 and lp.completed_lessons = lt.lesson_count
      )::bigint as completed_count,
      coalesce(sum(lp.attempts), 0)::bigint as attempts_count,
      avg(lp.average_best_score)::numeric as mean_best_score,
      coalesce(sum(lp.xp), 0)::bigint as xp_total
    from published_courses c
    left join lesson_totals lt on lt.course_id = c.id
    left join learner_progress lp on lp.course_id = c.id
    group by c.id, c.title
  )
  select
    cm.course_id,
    cm.course_title,
    case when cm.learner_count >= 5 then cm.learner_count else null end,
    case when cm.learner_count >= 5 then cm.completed_count else null end,
    case when cm.learner_count >= 5 then cm.attempts_count else null end,
    case when cm.learner_count >= 5 then round(cm.mean_best_score, 1) else null end,
    case when cm.learner_count >= 5 then cm.xp_total else null end,
    cm.learner_count < 5
  from course_metrics cm
  order by cm.course_title;
end;
$$;

revoke all on function bakenye_learning_private.get_learning_course_reports()
  from public, anon, authenticated;
grant execute on function bakenye_learning_private.get_learning_course_reports()
  to authenticated;

create or replace function public.get_learning_course_reports()
returns table (
  course_id uuid,
  course_title text,
  learners_started bigint,
  learners_completed_all bigint,
  total_attempts bigint,
  average_best_score numeric,
  total_xp_awarded bigint,
  privacy_suppressed boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select *
  from bakenye_learning_private.get_learning_course_reports();
$$;

revoke all on function public.get_learning_course_reports()
  from public, anon, authenticated;
grant execute on function public.get_learning_course_reports()
  to authenticated;

commit;
