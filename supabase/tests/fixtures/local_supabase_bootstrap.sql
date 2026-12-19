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
