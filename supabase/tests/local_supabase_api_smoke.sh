#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://127.0.0.1:54321}"
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ANON_KEY="${ANON_KEY:-${SUPABASE_ANON_KEY:-${PUBLISHABLE_KEY:-}}}"
if [[ -z "$ANON_KEY" ]]; then
  ANON_KEY="$(supabase status | awk -F"│" '/Publishable/ {gsub(/^[[:space:]]+|[[:space:]]+$/, "", $3); print $3; exit}')"
fi
: "${API_URL:?Supabase API_URL is required}"
: "${DB_URL:?Supabase DB_URL is required}"
: "${ANON_KEY:?Supabase ANON_KEY is required}"

course_id="90000000-0000-0000-0000-000000000001"
lesson_id="90000000-0000-0000-0000-000000000002"
exercise_id="90000000-0000-0000-0000-000000000003"
email="learning-smoke-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}@example.test"
password="LocalSmoke-Only-Password-2026!"

signup_json="$(curl --fail --silent --show-error \
  "$API_URL/auth/v1/signup" \
  -H "apikey: $ANON_KEY" \
  -H "Content-Type: application/json" \
  --data "$(jq -n --arg email "$email" --arg password "$password" '{email:$email,password:$password}')")"

user_id="$(jq -r '.user.id // empty' <<<"$signup_json")"
access_token="$(jq -r '.access_token // empty' <<<"$signup_json")"
if [[ ! "$user_id" =~ ^[0-9a-fA-F-]{36}$ || -z "$access_token" ]]; then
  echo "Local Auth signup did not return a user ID and access token. Check local email confirmation settings."
  jq '{user: .user, has_access_token: ((.access_token // "") != ""), msg}' <<<"$signup_json"
  exit 1
fi

psql "$DB_URL" -v ON_ERROR_STOP=1 <<SQL
insert into public.profiles (id, role, status)
values ('$user_id'::uuid, 'member', 'active');

insert into public.learning_courses
  (id, slug, title, description, language_code, level, status, created_by, published_at)
values
  ('$course_id', 'local-api-smoke-course', 'Local API smoke course',
   'Synthetic local CI content only.', 'lukenye', 'beginner', 'published',
   '$user_id'::uuid, now());

insert into public.learning_lessons
  (id, course_id, slug, title, summary, lesson_order, estimated_minutes,
   xp_reward, content, status, created_by, published_at)
values
  ('$lesson_id', '$course_id', 'local-api-smoke-lesson', 'Local API smoke lesson',
   'Synthetic local CI lesson.', 1, 5, 10,
   '[{"type":"paragraph","text":"Synthetic content used only by local CI."}]'::jsonb,
   'published', '$user_id'::uuid, now());

insert into public.learning_exercises
  (id, lesson_id, exercise_order, exercise_type, prompt, options, explanation, points)
values
  ('$exercise_id', '$lesson_id', 1, 'multiple_choice', 'Choose the correct test option.',
   '[{"id":"a","label":"Correct"},{"id":"b","label":"Incorrect"}]'::jsonb,
   'Synthetic explanation.', 1);

insert into public.learning_answer_keys (exercise_id, correct_answer)
values ('$exercise_id', '"a"'::jsonb);
SQL

request_status="$(curl --silent --show-error --output /tmp/bakenye-anon-courses.json --write-out '%{http_code}' \
  "$API_URL/rest/v1/learning_courses?select=id&id=eq.$course_id" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY")"
test "$request_status" = "200"
jq -e --arg id "$course_id" 'length == 1 and .[0].id == $id' /tmp/bakenye-anon-courses.json >/dev/null

request_status="$(curl --silent --show-error --output /tmp/bakenye-learner-exercises.json --write-out '%{http_code}' \
  "$API_URL/rest/v1/learning_exercises?select=id&lesson_id=eq.$lesson_id" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $access_token")"
test "$request_status" = "200"
jq -e --arg id "$exercise_id" 'length == 1 and .[0].id == $id' /tmp/bakenye-learner-exercises.json >/dev/null

request_status="$(curl --silent --show-error --output /tmp/bakenye-answer-keys.json --write-out '%{http_code}' \
  "$API_URL/rest/v1/learning_answer_keys?select=exercise_id" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $access_token")"
test "$request_status" = "200"
jq -e 'length == 0' /tmp/bakenye-answer-keys.json >/dev/null

attempt_json="$(curl --fail --silent --show-error \
  "$API_URL/rest/v1/rpc/submit_learning_attempt" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $access_token" \
  -H "Content-Type: application/json" \
  --data "$(jq -n --arg lesson "$lesson_id" --arg exercise "$exercise_id" '{p_lesson_id:$lesson,p_answers:{($exercise):"a"}}')")"
jq -e '.passed == true and .score == 100 and .xp_awarded == 10' <<<"$attempt_json" >/dev/null

request_status="$(curl --silent --show-error --output /tmp/bakenye-progress.json --write-out '%{http_code}' \
  "$API_URL/rest/v1/learning_progress?select=lesson_id,xp_earned&lesson_id=eq.$lesson_id" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $access_token")"
test "$request_status" = "200"
jq -e --arg lesson "$lesson_id" 'length == 1 and .[0].lesson_id == $lesson and .[0].xp_earned == 10' /tmp/bakenye-progress.json >/dev/null

echo "Real local Auth JWT passed: published course readable anonymously, learner exercise access allowed, answer keys hidden, scoring RPC passed, and learner progress persisted."
