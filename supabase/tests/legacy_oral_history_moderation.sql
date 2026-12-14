-- Isolated RLS and approval-audit tests for legacy oral history.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email) values
  ('81000000-0000-0000-0000-000000000001', 'history-admin@test.invalid'),
  ('81000000-0000-0000-0000-000000000002', 'history-member@test.invalid')
on conflict (id) do nothing;

insert into public.profiles (id, role, status) values
  ('81000000-0000-0000-0000-000000000001', 'admin', 'active'),
  ('81000000-0000-0000-0000-000000000002', 'member', 'active')
on conflict (id) do nothing;

insert into public.oral_history (id, title, status, approved_by, approved_at)
values
  ('82000000-0000-0000-0000-000000000001', 'Synthetic pending history', 'pending', null, null),
  ('82000000-0000-0000-0000-000000000002', 'Synthetic approved history', 'approved',
   '81000000-0000-0000-0000-000000000001', now());

set local role anon;
do $$
declare v_count integer;
begin
  select count(*) into v_count from public.oral_history;
  if v_count <> 1 then
    raise exception 'FAIL: public role must see only approved oral history; saw % rows', v_count;
  end if;
  if exists (select 1 from public.oral_history where status <> 'approved') then
    raise exception 'FAIL: public role can read a non-approved oral history row';
  end if;
end;
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000002', true);
do $$
declare v_count integer;
begin
  select count(*) into v_count from public.oral_history;
  if v_count <> 1 then
    raise exception 'FAIL: ordinary member must see approved rows only; saw % rows', v_count;
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', '81000000-0000-0000-0000-000000000001', true);
do $$
declare v_count integer; v_approved_by uuid; v_approved_at timestamptz;
begin
  select count(*) into v_count from public.oral_history;
  if v_count <> 2 then
    raise exception 'FAIL: active admin must see all oral history moderation states; saw % rows', v_count;
  end if;

  update public.oral_history
    set status = 'approved'
    where id = '82000000-0000-0000-0000-000000000001';

  select approved_by, approved_at into v_approved_by, v_approved_at
    from public.oral_history
    where id = '82000000-0000-0000-0000-000000000001';

  if v_approved_by <> auth.uid() or v_approved_at is null then
    raise exception 'FAIL: approval update did not record reviewer identity and timestamp';
  end if;
end;
$$;

rollback;
