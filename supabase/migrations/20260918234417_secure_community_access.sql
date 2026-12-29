-- Apply atomically with the matching application release. No member data is deleted.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- Invoker functions preserve RLS; only the caller's own membership is visible.
create or replace function private.has_tier(required_tier text default 'free')
returns boolean language sql stable security invoker set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.memberships m
    where m.user_id = auth.uid() and m.status <> 'suspended'
      and case required_tier
        when 'free' then true
        when 'community' then m.tier in ('community','training','mentorship')
        when 'training' then m.tier in ('training','mentorship')
        when 'mentorship' then m.tier = 'mentorship'
        else false end
      and (required_tier = 'free' or (
        m.status in ('active','trialing')
        and (m.current_period_end is null or m.current_period_end > now())
      ))
  );
$$;
revoke all on function private.has_tier(text) from public, anon;
grant execute on function private.has_tier(text) to authenticated, service_role;

-- Replace the inspected policies together, including the recursive admin policies.
do $$ declare p record; begin
  for p in select tablename, policyname from pg_policies
    where schemaname = 'public' and tablename in
      ('profiles','memberships','spaces','posts','comments','reactions','events','event_registrations','notifications')
  loop execute format('drop policy %I on public.%I', p.policyname, p.tablename); end loop;
end $$;

revoke all on public.profiles, public.memberships, public.spaces, public.posts,
  public.comments, public.reactions, public.events, public.event_registrations,
  public.notifications from public, anon, authenticated;
grant select on public.profiles, public.memberships, public.spaces, public.posts,
  public.comments, public.reactions, public.events, public.event_registrations,
  public.notifications to authenticated;

-- Keep the existing profile upsert compatible, but never expose is_admin for writes.
alter table public.profiles alter column is_admin set default false;
grant insert (id,first_name,last_name,username,bio,role,church_name,location,avatar_url,
  banner_url,twitter_url,instagram_url,youtube_url,linkedin_url,website_url,church_website_url,updated_at)
  on public.profiles to authenticated;
grant update (id,first_name,last_name,username,bio,role,church_name,location,avatar_url,
  banner_url,twitter_url,instagram_url,youtube_url,linkedin_url,website_url,church_website_url,updated_at)
  on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to authenticated using (private.has_tier('free'));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and private.has_tier('free') and is_admin is false);
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) and private.has_tier('free'))
  with check (id = (select auth.uid()) and private.has_tier('free'));
-- Billing and entitlements are written only by trusted server code.
create policy memberships_read on public.memberships for select to authenticated using (user_id = (select auth.uid()));

create or replace function private.is_admin()
returns boolean language sql stable security invoker set search_path = '' as $$
  select auth.uid() is not null and private.has_tier('free') and exists (
    select 1 from public.profiles where id = auth.uid() and is_admin is true
  );
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated, service_role;

create policy spaces_read on public.spaces for select to authenticated
  using (is_active is true and private.has_tier(min_tier));

grant insert (author_id,space_id,title,body,post_type) on public.posts to authenticated;
grant update (title,body,updated_at,deleted_at) on public.posts to authenticated;
create policy posts_read on public.posts for select to authenticated using (
  deleted_at is null and private.has_tier('free') and
  (space_id is null or exists (select 1 from public.spaces s where s.id = space_id))
);
create policy posts_insert on public.posts for insert to authenticated with check (
  author_id = (select auth.uid()) and private.has_tier('free') and
  exists (select 1 from public.spaces s where s.id = space_id)
);
create policy posts_update on public.posts for update to authenticated
  using (author_id = (select auth.uid()) and private.has_tier('free') and
    (space_id is null or exists (select 1 from public.spaces s where s.id = space_id)))
  with check (author_id = (select auth.uid()) and private.has_tier('free') and
    (space_id is null or exists (select 1 from public.spaces s where s.id = space_id)));

grant insert (post_id,author_id,body,parent_comment_id) on public.comments to authenticated;
create policy comments_read on public.comments for select to authenticated using (
  deleted_at is null and exists (select 1 from public.posts p where p.id = post_id)
);
create policy comments_insert on public.comments for insert to authenticated with check (
  author_id = (select auth.uid()) and private.has_tier('free') and
  exists (select 1 from public.posts p where p.id = post_id) and parent_comment_id is null
);
-- Nested replies are not yet implemented; do not allow cross-space parent references.

grant insert (user_id,post_id,comment_id,reaction_type) on public.reactions to authenticated;
grant delete on public.reactions to authenticated;
create policy reactions_read on public.reactions for select to authenticated using (
  (post_id is not null and comment_id is null and exists (select 1 from public.posts p where p.id = post_id)) or
  (comment_id is not null and post_id is null and exists (select 1 from public.comments c where c.id = comment_id))
);
create policy reactions_insert on public.reactions for insert to authenticated with check (
  user_id = (select auth.uid()) and private.has_tier('free') and (
    (post_id is not null and comment_id is null and exists (select 1 from public.posts p where p.id = post_id)) or
    (comment_id is not null and post_id is null and exists (select 1 from public.comments c where c.id = comment_id))
  )
);
create policy reactions_delete on public.reactions for delete to authenticated
  using (user_id = (select auth.uid()) and private.has_tier('free'));

create policy events_read on public.events for select to authenticated using (
  private.has_tier(case when is_free is true then 'free' when min_tier = 'free' then 'community' else min_tier end)
  and (status <> 'ended' or replay_expires_at is null or replay_expires_at > now() or private.has_tier('community'))
);
grant insert (event_id,user_id) on public.event_registrations to authenticated;
create policy registrations_read on public.event_registrations for select to authenticated
  using (user_id = (select auth.uid()) and private.has_tier('free'));
create policy registrations_insert on public.event_registrations for insert to authenticated with check (
  user_id = (select auth.uid()) and private.has_tier('free') and
  exists (select 1 from public.events e where e.id = event_id and e.status = 'upcoming')
);
grant update (is_read) on public.notifications to authenticated;
create policy notifications_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and private.has_tier('free')
    and (post_id is null or exists (select 1 from public.posts p where p.id = post_id))
    and (event_id is null or exists (select 1 from public.events e where e.id = event_id))
    and (comment_id is null or exists (select 1 from public.comments c where c.id = comment_id)));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid()) and private.has_tier('free'))
  with check (user_id = (select auth.uid()) and private.has_tier('free'));

-- Keep public image reads; restrict writes to the owner, or an admin for space banners.
drop policy if exists "Authenticated users can update banners" on storage.objects;
drop policy if exists "Authenticated users can upload banners" on storage.objects;
drop policy if exists "Users can update their own avatar" on storage.objects;
drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy community_images_insert on storage.objects for insert to authenticated with check (
  private.has_tier('free') and (
    (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text) or
    (bucket_id = 'banners' and (storage.foldername(name))[1] = 'spaces' and private.is_admin())
  )
);
create policy community_images_update on storage.objects for update to authenticated using (
  private.has_tier('free') and (
    (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text) or
    (bucket_id = 'banners' and (storage.foldername(name))[1] = 'spaces' and private.is_admin())
  )
) with check (
  private.has_tier('free') and (
    (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text) or
    (bucket_id = 'banners' and (storage.foldername(name))[1] = 'spaces' and private.is_admin())
  )
);
update storage.buckets set file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/gif','image/webp']
  where id in ('avatars','banners');

alter function public.handle_new_user() set search_path = '';
revoke execute on function public.handle_new_user() from public, anon, authenticated;
alter function public.increment_post_reaction() set search_path = 'public';
revoke execute on function public.increment_post_reaction() from public, anon, authenticated;

-- Count maintenance runs only as a trigger after the originating write passes RLS.
-- Definer rights are required to update counts on somebody else's post, not its content.
create or replace function private.sync_post_counts()
returns trigger language plpgsql security definer set search_path = '' as $$
declare target uuid; delta integer;
begin
  if tg_op = 'DELETE' then target := old.post_id; delta := -1;
  else target := new.post_id; delta := 1; end if;
  if target is not null then
    if tg_table_name = 'reactions' then
      update public.posts set reaction_count = greatest(0,coalesce(reaction_count,0) + delta) where id = target;
    elsif tg_table_name = 'comments' then
      update public.posts set comment_count = greatest(0,coalesce(comment_count,0) + delta) where id = target;
    end if;
  end if;
  return null;
end;
$$;
revoke all on function private.sync_post_counts() from public, anon, authenticated;
drop trigger if exists on_reaction_insert on public.reactions;
create trigger on_reaction_change after insert or delete on public.reactions for each row execute function private.sync_post_counts();
create trigger on_comment_change after insert or delete on public.comments for each row execute function private.sync_post_counts();
notify pgrst, 'reload schema';
