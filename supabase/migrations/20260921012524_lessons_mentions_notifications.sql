alter table public.course_lessons add column content jsonb;
alter table public.course_lessons add constraint lesson_content_size check (content is null or (jsonb_typeof(content)='object' and octet_length(content::text)<=100000));
create table public.notification_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 replies boolean not null default true,
 mentions boolean not null default true
);
alter table public.notification_preferences enable row level security;
grant select,insert,update on public.notification_preferences to authenticated;
create policy preferences_read on public.notification_preferences for select to authenticated using (user_id=(select auth.uid()) and private.has_tier('free'));
create policy preferences_insert on public.notification_preferences for insert to authenticated with check (user_id=(select auth.uid()) and private.has_tier('free'));
create policy preferences_update on public.notification_preferences for update to authenticated using (user_id=(select auth.uid()) and private.has_tier('free')) with check (user_id=(select auth.uid()) and private.has_tier('free'));
alter table public.notifications add column source_key text unique;

-- Cross-member notification delivery requires a tightly scoped definer trigger.
-- Not exposed through the API and never callable directly by a member.
create function private.recipient_can_read_post(recipient uuid, target uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists (
  select 1 from public.posts p
  left join public.spaces s on s.id=p.space_id
  join public.memberships m on m.user_id=recipient
  where p.id=target and p.deleted_at is null and m.status <> 'suspended'
   and (p.space_id is null or (s.is_active is true and (
    s.min_tier='free' or (m.status in ('active','trialing') and (m.current_period_end is null or m.current_period_end>now()) and
     case s.min_tier when 'community' then m.tier in ('community','training','mentorship') when 'training' then m.tier in ('training','mentorship') when 'mentorship' then m.tier='mentorship' else false end)
   )))
 );
$$;
revoke all on function private.recipient_can_read_post(uuid,uuid) from public,anon,authenticated;

create function private.notify_post_mentions() returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid; raw_id text; old_ids jsonb := '[]'::jsonb;
begin
 if auth.uid() is null or auth.uid()<>new.author_id or new.deleted_at is not null or not private.recipient_can_read_post(auth.uid(),new.id) then return new; end if;
 if tg_op='UPDATE' then old_ids := jsonb_path_query_array(coalesce(old.content,'{}'::jsonb),'$.** ? (@.type == "mention").attrs.id'); end if;
 for raw_id in select distinct value #>> '{}' from jsonb_path_query(coalesce(new.content,'{}'::jsonb),'$.** ? (@.type == "mention").attrs.id') q(value) limit 10 loop
  if raw_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then continue; end if;
  recipient := raw_id::uuid;
  if recipient=new.author_id or old_ids @> jsonb_build_array(raw_id) then continue; end if;
  if private.recipient_can_read_post(recipient,new.id) and coalesce((select mentions from public.notification_preferences where user_id=recipient),true) then
   insert into public.notifications(user_id,type,actor_id,post_id,message,source_key)
   values(recipient,'mention',new.author_id,new.id,'Someone mentioned you in a post.','mention:'||new.id||':'||recipient) on conflict(source_key) do nothing;
  end if;
 end loop;
 return new;
end $$;
revoke all on function private.notify_post_mentions() from public,anon,authenticated;
create trigger notify_post_mentions after insert or update of content on public.posts for each row execute function private.notify_post_mentions();

create function private.notify_post_reply() returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid;
begin
 if auth.uid() is null or auth.uid()<>new.author_id or new.deleted_at is not null or not private.recipient_can_read_post(auth.uid(),new.post_id) then return new; end if;
 select author_id into recipient from public.posts where id=new.post_id;
 if recipient is null or recipient=new.author_id then return new; end if;
 if private.recipient_can_read_post(recipient,new.post_id) and coalesce((select replies from public.notification_preferences where user_id=recipient),true) then
  insert into public.notifications(user_id,type,actor_id,post_id,comment_id,message,source_key)
  values(recipient,'reply',new.author_id,new.post_id,new.id,'Someone replied to your post.','reply:'||new.id) on conflict(source_key) do nothing;
 end if;
 return new;
end $$;
revoke all on function private.notify_post_reply() from public,anon,authenticated;
create trigger notify_post_reply after insert on public.comments for each row execute function private.notify_post_reply();
