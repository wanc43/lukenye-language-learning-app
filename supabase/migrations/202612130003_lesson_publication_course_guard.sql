-- Prevent lessons from being published while their parent course is a draft.
-- Enforced in the database so direct API writes cannot bypass the admin UI.
-- Demoting a course also demotes its published lessons, preserving the invariant.

begin;

create or replace function public.enforce_learning_lesson_course_publication()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_course_status text;
begin
  if new.status = 'published' then
    select c.status
      into v_course_status
    from public.learning_courses c
    where c.id = new.course_id;

    if v_course_status is distinct from 'published' then
      raise exception 'A lesson can only be published after its course is published'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_learning_lesson_course_publication()
  from public, anon, authenticated;

drop trigger if exists learning_lesson_course_publication_guard
  on public.learning_lessons;

create trigger learning_lesson_course_publication_guard
before insert or update of status, course_id
on public.learning_lessons
for each row
execute function public.enforce_learning_lesson_course_publication();

-- A course cannot remain draft while one of its lessons remains published.
-- SECURITY DEFINER lets this invariant be maintained even when the editor's
-- row-level policies intentionally do not expose bulk lesson updates.
create or replace function public.demote_learning_lessons_with_course()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'draft' and old.status is distinct from 'draft' then
    update public.learning_lessons
    set status = 'draft', published_at = null
    where course_id = new.id
      and status = 'published';
  end if;

  return new;
end;
$$;

revoke all on function public.demote_learning_lessons_with_course()
  from public, anon, authenticated;

drop trigger if exists learning_course_demote_published_lessons
  on public.learning_courses;

create trigger learning_course_demote_published_lessons
after update of status
on public.learning_courses
for each row
execute function public.demote_learning_lessons_with_course();

commit;
