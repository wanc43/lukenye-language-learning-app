-- Idempotent learner submissions for clients retrying after an uncertain network result.
-- The same user/request ID returns the original server result instead of recording
-- a duplicate attempt. This does not make offline submissions valid or score locally.

begin;

create table if not exists bakenye_learning_private.learning_attempt_requests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null,
  lesson_id uuid not null references public.learning_lessons(id) on delete cascade,
  answers jsonb not null,
  result jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, request_id)
);

revoke all on table bakenye_learning_private.learning_attempt_requests
  from public, anon, authenticated;

create or replace function bakenye_learning_private.submit_learning_attempt_idempotent(
  p_lesson_id uuid,
  p_answers jsonb,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing_lesson_id uuid;
  v_existing_answers jsonb;
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_request_id is null then
    raise exception 'A request ID is required' using errcode = '22023';
  end if;

  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Answers must be a JSON object' using errcode = '22023';
  end if;

  insert into bakenye_learning_private.learning_attempt_requests (
    user_id, request_id, lesson_id, answers
  ) values (
    v_user_id, p_request_id, p_lesson_id, p_answers
  )
  on conflict (user_id, request_id) do nothing;

  select lesson_id, answers, result
    into v_existing_lesson_id, v_existing_answers, v_result
  from bakenye_learning_private.learning_attempt_requests
  where user_id = v_user_id and request_id = p_request_id
  for update;

  if v_existing_lesson_id <> p_lesson_id or v_existing_answers <> p_answers then
    raise exception 'Request ID was already used for a different submission'
      using errcode = '22023';
  end if;

  if v_result is not null then
    return v_result;
  end if;

  v_result := bakenye_learning_private.submit_learning_attempt(
    p_lesson_id, p_answers
  );

  update bakenye_learning_private.learning_attempt_requests
  set result = v_result
  where user_id = v_user_id and request_id = p_request_id;

  return v_result;
end;
$$;

revoke all on function bakenye_learning_private.submit_learning_attempt_idempotent(
  uuid, jsonb, uuid
) from public, anon, authenticated;
grant execute on function bakenye_learning_private.submit_learning_attempt_idempotent(
  uuid, jsonb, uuid
) to authenticated;

create or replace function public.submit_learning_attempt_idempotent(
  p_lesson_id uuid,
  p_answers jsonb,
  p_request_id uuid
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select bakenye_learning_private.submit_learning_attempt_idempotent(
    p_lesson_id, p_answers, p_request_id
  );
$$;

revoke all on function public.submit_learning_attempt_idempotent(
  uuid, jsonb, uuid
) from public, anon, authenticated;
grant execute on function public.submit_learning_attempt_idempotent(
  uuid, jsonb, uuid
) to authenticated;

commit;
