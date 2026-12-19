# Full local Supabase smoke test

The CI workflow now starts a disposable Supabase local stack using the pinned Supabase CLI version 3.6.0.

## What it verifies

1. Supabase Auth starts and responds to its health endpoint.
2. A minimal test-only `public.profiles` table is created against the real local Auth schema and `auth.users` table.
3. All learning migrations replay against the local Supabase Postgres instance.
4. The public learning table is reachable through the local PostgREST Data API.
5. The `bakenye_learning_private` schema is not included in the configured exposed API schemas; a request targeting it is rejected.

The tracked `supabase/config.toml` exposes only `public` and `graphql_public`. The learning private schema must remain absent from this list.

## Isolation and limits

- The CI job starts a disposable local stack; it does not link a hosted project.
- It does not use a project reference, access token, production credentials, or hosted database.
- The root `supabase_schema.sql` is deliberately not executed. It contains DROP statements and is not a safe migration baseline.
- The bootstrap creates only the profile columns required by the learning migrations. It does not reconstruct the full heritage platform schema.
- The local smoke test validates real Auth service availability and PostgREST schema exposure. It is not a complete signed-in browser workflow test, Storage policy test, or hosted-project compatibility sign-off.
- The isolated PostgreSQL 17 RLS/scoring/privacy harness remains in place for focused database assertions.

## Required before deployment

Verify the hosted project's Data API exposed-schema setting independently and confirm that `bakenye_learning_private` is excluded. Do not infer hosted settings from this local configuration alone.
