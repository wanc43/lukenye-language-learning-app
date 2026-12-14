-- Fail-closed moderation for legacy oral-history rows.
-- Existing rows become pending; nothing is publicly visible until reviewed again.
begin;

create or replace function public.is_bakenye_history_reviewer()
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
      and p.role in ('super_admin', 'admin', 'historian')
  );
$$;

revoke all on function public.is_bakenye_history_reviewer() from public, anon;
grant execute on function public.is_bakenye_history_reviewer() to authenticated;

alter table public.oral_history
  add column if not exists status text not null default 'pending',
  add column if not exists approved_by uuid references public.profiles(id) on delete set null,
  add column if not exists approved_at timestamptz;

alter table public.oral_history
  drop constraint if exists oral_history_moderation_status_check;
alter table public.oral_history
  add constraint oral_history_moderation_status_check
  check (status in ('pending', 'approved', 'rejected'));

alter table public.oral_history
  drop constraint if exists oral_history_approval_audit_check;
alter table public.oral_history
  add constraint oral_history_approval_audit_check
  check (
    (status = 'approved' and approved_by is not null and approved_at is not null)
    or (status in ('pending', 'rejected') and approved_by is null and approved_at is null)
  );

create index if not exists oral_history_status_created_idx
  on public.oral_history (status, created_at desc);

drop policy if exists "Anyone can view oral history" on public.oral_history;
drop policy if exists "Elders and historians can manage oral history" on public.oral_history;

create policy "Public can view approved oral history"
on public.oral_history for select
using (status = 'approved');

create policy "Active reviewers can view all oral history"
on public.oral_history for select to authenticated
using ((select public.is_bakenye_history_reviewer()));

create policy "Active reviewers can insert oral history"
on public.oral_history for insert to authenticated
with check (
  (select public.is_bakenye_history_reviewer())
  and status = 'pending'
  and approved_by is null
  and approved_at is null
);

create policy "Active reviewers can update oral history"
on public.oral_history for update to authenticated
using ((select public.is_bakenye_history_reviewer()))
with check ((select public.is_bakenye_history_reviewer()));

create policy "Active reviewers can delete oral history"
on public.oral_history for delete to authenticated
using ((select public.is_bakenye_history_reviewer()));

create or replace function public.set_oral_history_approval_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'approved' then
      new.approved_by := auth.uid();
      new.approved_at := now();
    else
      new.approved_by := null;
      new.approved_at := null;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.set_oral_history_approval_audit() from public, anon, authenticated;
drop trigger if exists oral_history_approval_audit on public.oral_history;
create trigger oral_history_approval_audit
before update on public.oral_history
for each row execute function public.set_oral_history_approval_audit();

commit;
