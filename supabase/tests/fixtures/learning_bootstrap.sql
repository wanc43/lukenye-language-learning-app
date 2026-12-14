-- Disposable Postgres compatibility layer for learning-engine migration tests.
-- This is test-only; it does not run against a hosted Supabase project.

\set ON_ERROR_STOP on

create role anon nologin;
create role authenticated nologin;

create schema auth;
create table auth.users (
  id uuid primary key,
  email text unique not null
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member',
  status text not null default 'active'
    check (status in ('active', 'suspended', 'pending'))
);

alter table public.profiles enable row level security;
create policy "Test fixture profiles readable" on public.profiles
  for select using (true);
grant select on public.profiles to anon, authenticated;


-- Minimal legacy oral-history contract for isolated moderation migration tests.
create table public.oral_history (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  elder text,
  narrator text,
  clan text,
  role text,
  topic text default 'Tradition',
  duration text,
  duration_seconds integer default 0,
  image_url text,
  audio_url text,
  recording_date text,
  transcription jsonb default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.oral_history enable row level security;
grant select, insert, update, delete on public.oral_history to anon, authenticated;

insert into public.oral_history (id, title)
values ('83000000-0000-0000-0000-000000000001', 'Synthetic pre-migration legacy row')
on conflict (id) do nothing;
