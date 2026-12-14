-- Disposable RLS tests for media moderation metadata.
-- Run after all migrations against the isolated CI database only.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email) values
  ('80000000-0000-0000-0000-000000000001', 'media-admin@test.invalid'),
  ('80000000-0000-0000-0000-000000000002', 'media-member@test.invalid')
on conflict (id) do nothing;

insert into public.profiles (id, role, status) values
  ('80000000-0000-0000-0000-000000000001', 'admin', 'active'),
  ('80000000-0000-0000-0000-000000000002', 'member', 'active')
on conflict (id) do nothing;

-- A broad permissive policy simulates a future/general Storage policy.
-- The bucket-specific restrictive policy must still deny non-admin access.
create policy "test broad authenticated storage access"
on storage.objects for all to authenticated
using (true) with check (true);

set local role authenticated;
select set_config('request.jwt.claim.sub', '80000000-0000-0000-0000-000000000002', true);

do $$
begin
  if public.is_bakenye_media_admin() then
    raise exception 'FAIL: ordinary member was treated as media administrator';
  end if;
end;
$$;

insert into public.media_assets
  (bucket_id, storage_path, asset_kind, mime_type, size_bytes, uploaded_by)
values
  ('bakenye-community-private', '80000000-0000-0000-0000-000000000002/sample-image.png',
   'community_submission', 'image/png', 128, auth.uid());

do $$
begin
  begin
    insert into public.media_assets
      (bucket_id, storage_path, asset_kind, mime_type, size_bytes, uploaded_by)
    values
      ('bakenye-official-audio-private', '80000000-0000-0000-0000-000000000002/recording.webm',
       'official_recording', 'audio/webm', 256, auth.uid());
    raise exception 'FAIL: ordinary member created an official recording metadata row';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

do $$
begin
  begin
    insert into storage.objects (bucket_id, name, owner_id)
    values ('bakenye-official-recordings-private-v1', 'member/forbidden.webm', auth.uid()::text);
    raise exception 'FAIL: ordinary member uploaded to private official recordings bucket';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', '80000000-0000-0000-0000-000000000001', true);
do $$
declare
  v_id uuid;
  v_reviewer uuid;
  v_reviewed_at timestamptz;
begin
  if not public.is_bakenye_media_admin() then
    raise exception 'FAIL: active admin was denied media administrator access';
  end if;

  if (select public from storage.buckets where id = 'bakenye-official-recordings-private-v1') is distinct from false then
    raise exception 'FAIL: official recordings bucket is not private';
  end if;

  insert into storage.objects (bucket_id, name, owner_id)
  values ('bakenye-official-recordings-private-v1', 'synthetic/admin-recording.webm', auth.uid()::text);

  insert into public.media_assets
    (bucket_id, storage_path, asset_kind, mime_type, size_bytes, uploaded_by, consent_confirmed, consent_text_version, consent_confirmed_at)
  values
    ('bakenye-official-recordings-private-v1', '80000000-0000-0000-0000-000000000001/synthetic-recording.webm',
     'official_recording', 'audio/webm', 512, auth.uid(), true, 'test-consent-v1', now())
  returning id into v_id;

  update public.media_assets set status = 'approved' where id = v_id;
  select reviewed_by, reviewed_at into v_reviewer, v_reviewed_at
  from public.media_assets where id = v_id;

  if v_reviewer <> auth.uid() or v_reviewed_at is null then
    raise exception 'FAIL: approval did not write reviewer audit metadata';
  end if;
end;
$$;

rollback;
