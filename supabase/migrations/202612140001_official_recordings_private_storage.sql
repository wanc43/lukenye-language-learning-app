-- Private, administrator-only bucket for official oral-history recordings.
-- Uses a new dedicated bucket; never changes the visibility of legacy buckets.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'bakenye-official-recordings-private-v1',
  'bakenye-official-recordings-private-v1',
  false,
  26214400,
  array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav']
)
on conflict (id) do nothing;

do $$
declare
  v_public boolean;
begin
  select public into v_public
  from storage.buckets
  where id = 'bakenye-official-recordings-private-v1';

  if v_public is distinct from false then
    raise exception 'Official recordings bucket must remain private';
  end if;
end;
$$;

drop policy if exists "bakenye_official_recordings_admin_read" on storage.objects;
create policy "bakenye_official_recordings_admin_read"
on storage.objects for select to authenticated
using (
  bucket_id = 'bakenye-official-recordings-private-v1'
  and (select public.is_bakenye_media_admin())
);

drop policy if exists "bakenye_official_recordings_admin_insert" on storage.objects;
create policy "bakenye_official_recordings_admin_insert"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'bakenye-official-recordings-private-v1'
  and (select public.is_bakenye_media_admin())
);

drop policy if exists "bakenye_official_recordings_admin_delete" on storage.objects;
create policy "bakenye_official_recordings_admin_delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'bakenye-official-recordings-private-v1'
  and (select public.is_bakenye_media_admin())
);


-- Restrictive policies make the bucket boundary effective even if a broad
-- permissive Storage policy is added elsewhere in the project.
drop policy if exists "bakenye_official_recordings_admin_read_guard" on storage.objects;
create policy "bakenye_official_recordings_admin_read_guard"
on storage.objects as restrictive for select to authenticated
using (
  bucket_id <> 'bakenye-official-recordings-private-v1'
  or (select public.is_bakenye_media_admin())
);

drop policy if exists "bakenye_official_recordings_admin_insert_guard" on storage.objects;
create policy "bakenye_official_recordings_admin_insert_guard"
on storage.objects as restrictive for insert to authenticated
with check (
  bucket_id <> 'bakenye-official-recordings-private-v1'
  or (select public.is_bakenye_media_admin())
);

drop policy if exists "bakenye_official_recordings_admin_delete_guard" on storage.objects;
create policy "bakenye_official_recordings_admin_delete_guard"
on storage.objects as restrictive for delete to authenticated
using (
  bucket_id <> 'bakenye-official-recordings-private-v1'
  or (select public.is_bakenye_media_admin())
);

alter table public.media_assets
  add column if not exists consent_confirmed boolean not null default false,
  add column if not exists consent_text_version text,
  add column if not exists consent_confirmed_at timestamptz;

alter table public.media_assets
  drop constraint if exists media_assets_official_consent_required;
alter table public.media_assets
  add constraint media_assets_official_consent_required
  check (
    asset_kind <> 'official_recording'
    or (
      consent_confirmed = true
      and consent_text_version is not null
      and consent_confirmed_at is not null
    )
  );

commit;
