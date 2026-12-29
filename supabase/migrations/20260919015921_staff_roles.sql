-- Existing administrators remain administrators via is_admin.
alter table public.profiles add column staff_role text not null default 'member'
  check (staff_role in ('member','moderator','course_manager'));
-- Existing column-scoped profile write grants deliberately exclude staff_role.
create table public.staff_role_audit (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid references auth.users(id) on delete set null,
 target_id uuid references auth.users(id) on delete set null,
 previous_role text not null,
 new_role text not null,
 created_at timestamptz not null default now()
);
alter table public.staff_role_audit enable row level security;
revoke all on public.staff_role_audit from public, anon, authenticated;
grant all on public.staff_role_audit to service_role;
create index staff_audit_actor on public.staff_role_audit(actor_id);
create index staff_audit_target on public.staff_role_audit(target_id);

-- Server-only, invoker-security RPC. Serializes role changes and rechecks the actor
-- inside the transaction so two admins cannot concurrently demote one another.
create function public.set_member_staff_role(target_user uuid, requested_role text, actor_user uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare old_role text;
begin
 perform pg_advisory_xact_lock(731940182);
 if actor_user = target_user or requested_role not in ('member','moderator','course_manager','admin') then
   raise exception 'Invalid permission change';
 end if;
 if not exists (select 1 from public.profiles p join public.memberships m on m.user_id=p.id
   where p.id=actor_user and p.is_admin and m.status <> 'suspended') then
   raise exception 'Administrator required';
 end if;
 if not exists (select 1 from public.memberships where user_id=target_user and
   (requested_role='member' or status <> 'suspended')) then raise exception 'Member unavailable'; end if;
 select case when is_admin then 'admin' else staff_role end into old_role from public.profiles where id=target_user for update;
 if not found then raise exception 'Member unavailable'; end if;
 update public.profiles set is_admin=(requested_role='admin'), staff_role=case when requested_role='admin' then 'member' else requested_role end where id=target_user;
 insert into public.staff_role_audit(actor_id,target_id,previous_role,new_role) values(actor_user,target_user,old_role,requested_role);
end $$;
revoke all on function public.set_member_staff_role(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.set_member_staff_role(uuid,text,uuid) to service_role;

create function private.can_moderate() returns boolean language sql stable security invoker set search_path = '' as $$
 select private.has_tier('free') and exists(select 1 from public.profiles where id=auth.uid() and (is_admin or staff_role='moderator'));
$$;
revoke all on function private.can_moderate() from public, anon;
grant execute on function private.can_moderate() to authenticated, service_role;

drop policy community_images_insert on storage.objects;
drop policy community_images_update on storage.objects;
create policy community_images_insert on storage.objects for insert to authenticated with check (
  private.has_tier('free') and (
    (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text) or
    (bucket_id = 'banners' and (storage.foldername(name))[1] = 'spaces' and private.can_moderate())
  )
);
create policy community_images_update on storage.objects for update to authenticated using (
  private.has_tier('free') and (
    (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text) or
    (bucket_id = 'banners' and (storage.foldername(name))[1] = 'spaces' and private.can_moderate())
  )
) with check (
  private.has_tier('free') and (
    (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text) or
    (bucket_id = 'banners' and (storage.foldername(name))[1] = 'spaces' and private.can_moderate())
  )
);
