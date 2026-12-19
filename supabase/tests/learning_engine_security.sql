-- Disposable integration checks for the learning engine.
-- Run only against a freshly bootstrapped local/test database.

\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'admin@test.invalid'),
  ('00000000-0000-0000-0000-000000000002', 'suspended-admin@test.invalid'),
  ('00000000-0000-0000-0000-000000000003', 'pending-historian@test.invalid'),
  ('00000000-0000-0000-0000-000000000004', 'member@test.invalid'),
  ('00000000-0000-0000-0000-000000000005', 'learner-1@test.invalid'),
  ('00000000-0000-0000-0000-000000000006', 'learner-2@test.invalid'),
  ('00000000-0000-0000-0000-000000000007', 'learner-3@test.invalid'),
  ('00000000-0000-0000-0000-000000000008', 'learner-4@test.invalid'),
  ('00000000-0000-0000-0000-000000000009', 'learner-5@test.invalid');

insert into public.profiles (id, role, status) values
  ('00000000-0000-0000-0000-000000000001', 'admin', 'active'),
  ('00000000-0000-0000-0000-000000000002', 'admin', 'suspended'),
  ('00000000-0000-0000-0000-000000000003', 'historian', 'pending'),
  ('00000000-0000-0000-0000-000000000004', 'member', 'active'),
  ('00000000-0000-0000-0000-000000000005', 'member', 'active'),
  ('00000000-0000-0000-0000-000000000006', 'member', 'active'),
  ('00000000-0000-0000-0000-000000000007', 'member', 'active'),
  ('00000000-0000-0000-0000-000000000008', 'member', 'active'),
  ('00000000-0000-0000-0000-000000000009', 'member', 'active');

insert into public.learning_courses
  (id, slug, title, description, status, created_by, published_at)
values
  ('10000000-0000-0000-0000-000000000001', 'test-course', 'Test Course',
   'Synthetic course used only by the database security test.', 'published',
   '00000000-0000-0000-0000-000000000001', now());

insert into public.learning_lessons
  (id, course_id, slug, title, summary, lesson_order, estimated_minutes,
   xp_reward, content, status, created_by, published_at)
values
  ('20000000-0000-0000-0000-000000000001',
   '10000000-0000-0000-0000-000000000001',
   'test-lesson', 'Test Lesson', 'Synthetic lesson.', 1, 5, 10,
   '[{"type":"text","content":"Synthetic test content"}]'::jsonb,
   'published', '00000000-0000-0000-0000-000000000001', now());

insert into public.learning_exercises
  (id, lesson_id, exercise_order, exercise_type, prompt, options, explanation, points)
values
  ('30000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001',
   1, 'multiple_choice', 'Choose the test answer.',
   '["a","b"]'::jsonb, 'Synthetic explanation.', 1);

insert into public.learning_answer_keys (exercise_id, correct_answer)
values ('30000000-0000-0000-0000-000000000001', '"a"'::jsonb);

-- Anonymous users must never be treated as editors, even though the public
-- wrapper is called from RLS policies.
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
declare
  v_count integer;
begin
  if public.is_learning_editor() then
    raise exception 'FAIL: anon was treated as a learning editor';
  end if;

  select count(*) into v_count from public.learning_courses;
  if v_count <> 1 then
    raise exception 'FAIL: anon cannot read the published course';
  end if;

  if has_function_privilege('anon', 'public.get_learning_course_reports()', 'EXECUTE') then
    raise exception 'FAIL: anon can execute the editor-only reports RPC';
  end if;
end;
$$;
reset role;

-- Active administrators are editors; learners cannot read answer keys and
-- scoring must happen server-side with XP awarded only on first pass.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
do $$
begin
  if not public.is_learning_editor() then
    raise exception 'FAIL: active administrator was denied editor access';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000005', true);
do $$
declare
  v_count integer;
  v_result jsonb;
  v_first jsonb;
  v_retry jsonb;
  v_attempts_before integer;
  v_attempts_after integer;
begin
  select count(*) into v_count from public.learning_answer_keys;
  if v_count <> 0 then
    raise exception 'FAIL: learner can read private answer keys';
  end if;

  select count(*) into v_count from public.learning_exercises;
  if v_count <> 1 then
    raise exception 'FAIL: learner cannot read published exercises';
  end if;

  v_result := public.submit_learning_attempt(
    '20000000-0000-0000-0000-000000000001',
    jsonb_build_object('30000000-0000-0000-0000-000000000001', 'a')
  );
  if v_result->>'score' <> '100' or v_result->>'passed' <> 'true'
     or v_result->>'xp_awarded' <> '10' then
    raise exception 'FAIL: first-pass scoring or XP is incorrect: %', v_result;
  end if;

  v_result := public.submit_learning_attempt(
    '20000000-0000-0000-0000-000000000001',
    jsonb_build_object('30000000-0000-0000-0000-000000000001', 'a')
  );
  if v_result->>'xp_awarded' <> '0' then
    raise exception 'FAIL: XP was awarded more than once: %', v_result;
  end if;

  -- Repeating the same mobile request must return the original result and
  -- must not create a second attempt.
  v_first := public.submit_learning_attempt_idempotent(
    '20000000-0000-0000-0000-000000000001',
    jsonb_build_object('30000000-0000-0000-0000-000000000001', 'a'),
    '40000000-0000-0000-0000-000000000001'
  );
  select count(*) into v_attempts_before
  from public.learning_attempts
  where user_id = auth.uid()
    and lesson_id = '20000000-0000-0000-0000-000000000001';

  v_retry := public.submit_learning_attempt_idempotent(
    '20000000-0000-0000-0000-000000000001',
    jsonb_build_object('30000000-0000-0000-0000-000000000001', 'a'),
    '40000000-0000-0000-0000-000000000001'
  );
  if v_first->>'attempt_id' <> v_retry->>'attempt_id' then
    raise exception 'FAIL: retry did not return the original attempt result';
  end if;

  select count(*) into v_attempts_after
  from public.learning_attempts
  where user_id = auth.uid()
    and lesson_id = '20000000-0000-0000-0000-000000000001';
  if v_attempts_after <> v_attempts_before then
    raise exception 'FAIL: idempotent retry inserted a duplicate attempt';
  end if;

  begin
    perform public.submit_learning_attempt_idempotent(
      '20000000-0000-0000-0000-000000000001',
      jsonb_build_object('30000000-0000-0000-0000-000000000001', 'b'),
      '40000000-0000-0000-0000-000000000001'
    );
    raise exception 'FAIL: request ID reuse with a different payload was accepted';
  exception
    when invalid_parameter_value then null;
  end;

  select count(*) into v_count
  from public.learning_progress
  where user_id = auth.uid();
  if v_count <> 1 then
    raise exception 'FAIL: learner cannot read their own progress';
  end if;

  v_result := public.get_my_learning_streak();
  if (v_result->>'current_streak')::integer <> 1
     or (v_result->>'longest_streak')::integer <> 1
     or (v_result->>'active_today')::boolean is not true then
    raise exception 'FAIL: server learning streak did not include today activity: %', v_result;
  end if;
end;
$$;

-- Ordinary members must not be able to edit published curriculum.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
do $$
declare
  v_rows integer;
begin
  update public.learning_courses
  set title = 'Member attempted edit'
  where id = '10000000-0000-0000-0000-000000000001';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'FAIL: ordinary member modified a course';
  end if;
end;
$$;

-- Adding and editing exercises in a published lesson must atomically return
-- the lesson to draft. The exercise and answer key are saved together.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
do $$
declare
  v_exercise_id uuid;
  v_status text;
begin
  v_exercise_id := public.save_learning_exercise(
    null,
    '20000000-0000-0000-0000-000000000001',
    'true_false',
    'Synthetic true/false exercise.',
    '["true","false"]'::jsonb,
    'Synthetic explanation.',
    1,
    'true'::jsonb
  );

  select status into v_status
  from public.learning_lessons
  where id = '20000000-0000-0000-0000-000000000001';
  if v_status <> 'draft' then
    raise exception 'FAIL: adding an exercise did not unpublish the lesson';
  end if;

  update public.learning_lessons
  set status = 'published', published_at = now()
  where id = '20000000-0000-0000-0000-000000000001';

  perform public.save_learning_exercise(
    v_exercise_id,
    '20000000-0000-0000-0000-000000000001',
    'true_false',
    'Updated synthetic exercise.',
    '["true","false"]'::jsonb,
    'Updated explanation.',
    1,
    'false'::jsonb
  );

  select status into v_status
  from public.learning_lessons
  where id = '20000000-0000-0000-0000-000000000001';
  if v_status <> 'draft' then
    raise exception 'FAIL: editing an exercise did not unpublish the lesson';
  end if;
end;
$$;

-- Suspended and pending privileged accounts must not retain editor access or
-- be able to call privileged editor/report RPCs.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
do $$
begin
  if public.is_learning_editor() then
    raise exception 'FAIL: suspended administrator retained editor access';
  end if;

  begin
    perform public.save_learning_exercise(
      null,
      '20000000-0000-0000-0000-000000000001',
      'true_false',
      'Should be denied.',
      '["true","false"]'::jsonb,
      '',
      1,
      'true'::jsonb
    );
    raise exception 'FAIL: suspended administrator saved an exercise';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
do $$
begin
  if public.is_learning_editor() then
    raise exception 'FAIL: pending historian retained editor access';
  end if;
end;
$$;

-- Return to the database owner to seed synthetic aggregate progress.
reset role;
update public.learning_lessons
set status = 'published', published_at = now()
where id = '20000000-0000-0000-0000-000000000001';

-- One learner: every metric must be suppressed.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
do $$
declare
  v_report record;
begin
  select * into v_report
  from public.get_learning_course_reports()
  where course_id = '10000000-0000-0000-0000-000000000001';

  if not v_report.privacy_suppressed or v_report.learners_started is not null then
    raise exception 'FAIL: small-cohort report was not suppressed';
  end if;
end;
$$;
reset role;

-- Add four synthetic learners so the cohort reaches the privacy threshold.
insert into public.learning_progress
  (user_id, lesson_id, best_score, attempts_count, xp_earned, completed_at, last_attempt_at)
values
  ('00000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000001', 90, 2, 10, now(), now()),
  ('00000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000001', 90, 2, 10, now(), now()),
  ('00000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000001', 90, 2, 10, now(), now()),
  ('00000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000001', 90, 2, 10, now(), now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
do $$
declare
  v_report record;
begin
  select * into v_report
  from public.get_learning_course_reports()
  where course_id = '10000000-0000-0000-0000-000000000001';

  if v_report.privacy_suppressed or v_report.learners_started <> 5
     or v_report.learners_completed_all <> 5 then
    raise exception 'FAIL: report did not reveal aggregate metrics at five learners';
  end if;
end;
$$;

rollback;
