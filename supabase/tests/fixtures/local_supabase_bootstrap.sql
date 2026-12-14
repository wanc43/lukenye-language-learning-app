-- Test-only baseline for a disposable full Supabase local stack.
-- Supabase Auth owns auth.users and auth.uid(); do not create substitutes here.
-- This intentionally creates only the profile contract required by learning migrations.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member',
  status text not null default 'active'
    check (status in ('active', 'suspended', 'pending'))
);

alter table public.profiles enable row level security;
grant usage on schema public to anon, authenticated;
grant select on public.profiles to anon, authenticated;


-- Minimal legacy oral-history contract for the fail-closed publication migration.
create table if not exists public.oral_history (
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
