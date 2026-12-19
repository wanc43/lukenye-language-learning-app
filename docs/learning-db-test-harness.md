# Learning database test harness

The learning migrations now have an isolated PostgreSQL 17 integration test job in GitHub Actions.

## What the job does

1. Starts a disposable PostgreSQL 17 service container.
2. Creates test-only `anon` and `authenticated` roles.
3. Creates a minimal `auth.uid()` compatibility function and a minimal `public.profiles` contract matching the columns the learning migration relies on.
4. Applies every learning migration in timestamp order with `ON_ERROR_STOP=1`.
5. Runs synthetic-data security tests inside a transaction and rolls the fixtures back.

## Covered assertions

- Anonymous callers are not learning editors and cannot execute editor reporting.
- Active administrators are editors; suspended administrators and pending historians are not.
- Learners can read published exercises but cannot read private answer keys.
- Learners can submit attempts; scoring is server-side and first-pass XP is awarded only once.
- Mobile request IDs make retries idempotent; replaying the same request returns the original attempt without inserting a duplicate, and reusing an ID with a different payload is rejected.
- Learning streaks are derived from server-recorded attempts and tested against the Uganda calendar.
- Ordinary members cannot edit published curriculum.
- Creating or editing an exercise in a published lesson returns the lesson to draft.
- A course report suppresses metrics for one learner and reveals aggregate metrics at five learners.
- No learner identity fields are returned by the report RPC.

## Latest run

GitHub Actions run `49029184627` passed both jobs:
- TypeScript, dependency audit, and production build.
- Migration replay and learning RLS/scoring/privacy tests on PostgreSQL 17.

## Important limits

This is a disposable PostgreSQL integration harness, not a full Supabase local stack. It emulates only the Auth UID function and profile table contract needed by these migrations. It does not validate PostgREST exposure, Supabase Dashboard API settings, real JWT issuance, Storage policies, or hosted-project compatibility.

The private schema `bakenye_learning_private` must still be explicitly excluded from Supabase Dashboard → API → Exposed schemas before any hosted deployment. No hosted Supabase project has been modified.
