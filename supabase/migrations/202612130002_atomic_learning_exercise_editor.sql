-- Atomic editor operation for exercise content and private answer keys.
-- Any edit to a published lesson returns it to draft in the same transaction.

begin;

create or replace function bakenye_learning_private.save_learning_exercise(
  p_exercise_id uuid,
  p_lesson_id uuid,
  p_exercise_type text,
  p_prompt text,
  p_options jsonb,
  p_explanation text,
  p_points integer,
  p_correct_answer jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lesson_status text;
  v_existing_lesson_id uuid;
  v_exercise_id uuid;
  v_next_order integer;
begin
  if auth.uid() is null or not public.is_learning_editor() then
    raise exception 'Learning editor access required' using errcode = '42501';
  end if;

  if p_exercise_type not in ('multiple_choice', 'true_false', 'translation', 'matching')
     or nullif(trim(p_prompt), '') is null
     or p_options is null
     or jsonb_typeof(p_options) <> 'array'
     or p_correct_answer is null
     or jsonb_typeof(p_correct_answer) = 'null'
     or p_points is null
     or p_points < 1
     or p_points > 100 then
    raise exception 'Invalid exercise payload' using errcode = '22023';
  end if;

  select l.status into v_lesson_status
  from public.learning_lessons l
  where l.id = p_lesson_id
  for update;

  if not found then
    raise exception 'Lesson not found' using errcode = 'P0002';
  end if;

  -- Any content change to a published lesson must take it out of circulation,
  -- including the creation of a new exercise.
  if v_lesson_status = 'published' then
    update public.learning_lessons
    set status = 'draft', published_at = null, updated_at = now()
    where id = p_lesson_id;
  end if;

  if p_exercise_id is null then
    select coalesce(max(e.exercise_order), 0) + 1 into v_next_order
    from public.learning_exercises e
    where e.lesson_id = p_lesson_id;

    insert into public.learning_exercises (
      lesson_id, exercise_order, exercise_type, prompt, options, explanation, points
    ) values (
      p_lesson_id, v_next_order, p_exercise_type, trim(p_prompt), p_options,
      coalesce(p_explanation, ''), p_points
    )
    returning id into v_exercise_id;

    insert into public.learning_answer_keys (exercise_id, correct_answer)
    values (v_exercise_id, p_correct_answer);
  else
    select e.lesson_id into v_existing_lesson_id
    from public.learning_exercises e
    where e.id = p_exercise_id
    for update;

    if not found or v_existing_lesson_id <> p_lesson_id then
      raise exception 'Exercise not found in the selected lesson' using errcode = 'P0002';
    end if;

    update public.learning_exercises
    set exercise_type = p_exercise_type,
        prompt = trim(p_prompt),
        options = p_options,
        explanation = coalesce(p_explanation, ''),
        points = p_points
    where id = p_exercise_id;

    insert into public.learning_answer_keys (exercise_id, correct_answer, updated_at)
    values (p_exercise_id, p_correct_answer, now())
    on conflict (exercise_id) do update
      set correct_answer = excluded.correct_answer,
          updated_at = excluded.updated_at;

    v_exercise_id := p_exercise_id;
  end if;

  return v_exercise_id;
end;
$$;

revoke all on function bakenye_learning_private.save_learning_exercise(
  uuid, uuid, text, text, jsonb, text, integer, jsonb
) from public, anon, authenticated;
grant execute on function bakenye_learning_private.save_learning_exercise(
  uuid, uuid, text, text, jsonb, text, integer, jsonb
) to authenticated;

create or replace function public.save_learning_exercise(
  p_exercise_id uuid,
  p_lesson_id uuid,
  p_exercise_type text,
  p_prompt text,
  p_options jsonb,
  p_explanation text,
  p_points integer,
  p_correct_answer jsonb
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select bakenye_learning_private.save_learning_exercise(
    p_exercise_id, p_lesson_id, p_exercise_type, p_prompt, p_options,
    p_explanation, p_points, p_correct_answer
  );
$$;

revoke all on function public.save_learning_exercise(
  uuid, uuid, text, text, jsonb, text, integer, jsonb
) from public, anon, authenticated;
grant execute on function public.save_learning_exercise(
  uuid, uuid, text, text, jsonb, text, integer, jsonb
) to authenticated;

commit;
