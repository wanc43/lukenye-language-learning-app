-- Durable moderation metadata for private Bakenye media.
-- Storage bucket configuration and object policies are intentionally not changed here:
-- the existing hosted Storage state has not been inspected or verified.
begin;

create or replace function public.is_bakenye_media_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.status = 'active'
      and (p.role in ('super_admin', 'admin') or p.is_admin = true)
  );
$$;

revoke all on function public.is_bakenye_media_admin() from public, anon;
grant execute on function public.is_bakenye_media_admin() to authenticated;

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null,
  storage_path text not null,
  asset_kind text not null default 'community_submission'
    check (asset_kind in ('community_submission', 'official_recording')),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  title text,
  description text,
  attribution text,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket_id, storage_path),
  check (
    (status = 'pending' and reviewed_by is null and reviewed_at is null)
    or (status in ('approved', 'rejected') and reviewed_by is not null and reviewed_at is not null)
  )
);

create index if not exists media_assets_status_created_idx
  on public.media_assets (status, created_at desc);
create index if not exists media_assets_uploader_created_idx
  on public.media_assets (uploaded_by, created_at desc);

alter table public.media_assets enable row level security;

revoke all on public.media_assets from anon, authenticated;
grant select, insert on public.media_assets to authenticated;
grant update, delete on public.media_assets to authenticated;

drop policy if exists "media_assets_select_owner_or_admin" on public.media_assets;
create policy "media_assets_select_owner_or_admin"
on public.media_assets for select to authenticated
using (uploaded_by = (select auth.uid()) or (select public.is_bakenye_media_admin()));

drop policy if exists "media_assets_insert_own_pending" on public.media_assets;
create policy "media_assets_insert_own_pending"
on public.media_assets for insert to authenticated
with check (
  uploaded_by = (select auth.uid())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and (
    asset_kind = 'community_submission'
    or (asset_kind = 'official_recording' and (select public.is_bakenye_media_admin()))
  )
);

drop policy if exists "media_assets_admin_update" on public.media_assets;
create policy "media_assets_admin_update"
on public.media_assets for update to authenticated
using ((select public.is_bakenye_media_admin()))
with check ((select public.is_bakenye_media_admin()));

drop policy if exists "media_assets_admin_delete" on public.media_assets;
create policy "media_assets_admin_delete"
on public.media_assets for delete to authenticated
using ((select public.is_bakenye_media_admin()));

create or replace function public.set_media_asset_review_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'pending' then
      new.reviewed_by := null;
      new.reviewed_at := null;
    else
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_media_asset_review_audit() from public, anon, authenticated;
drop trigger if exists media_assets_review_audit on public.media_assets;
create trigger media_assets_review_audit
before update on public.media_assets
for each row execute function public.set_media_asset_review_audit();

commit;
