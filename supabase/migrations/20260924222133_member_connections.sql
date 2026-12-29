create table public.member_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_id uuid not null references auth.users(id) on delete cascade,
  notify_posts boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  constraint member_follows_no_self check (follower_id <> followed_id)
);
create index member_follows_followed_idx on public.member_follows(followed_id);
alter table public.member_follows enable row level security;
revoke all on public.member_follows from public, anon, authenticated;
grant select, insert, delete on public.member_follows to authenticated;
grant update (notify_posts) on public.member_follows to authenticated;
create policy member_follows_read on public.member_follows for select to authenticated
  using ((follower_id = (select auth.uid()) or followed_id = (select auth.uid())) and private.has_tier('free'));
create policy member_follows_insert on public.member_follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and private.has_tier('free') and exists
    (select 1 from public.profiles profile where profile.id = followed_id));
create policy member_follows_delete on public.member_follows for delete to authenticated
  using (follower_id = (select auth.uid()) and private.has_tier('free'));
create policy member_follows_update on public.member_follows for update to authenticated
  using (follower_id = (select auth.uid()) and private.has_tier('free'))
  with check (follower_id = (select auth.uid()) and private.has_tier('free'));

create table public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id),
  recipient_id uuid not null references auth.users(id),
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  constraint direct_messages_no_self check (sender_id <> recipient_id)
);
create index direct_messages_sender_idx on public.direct_messages(sender_id, created_at desc);
create index direct_messages_recipient_idx on public.direct_messages(recipient_id, created_at desc);
alter table public.direct_messages enable row level security;
revoke all on public.direct_messages from public, anon, authenticated;
grant select on public.direct_messages to authenticated;
create policy direct_messages_read on public.direct_messages for select to authenticated
  using ((sender_id = (select auth.uid()) or recipient_id = (select auth.uid())) and private.has_tier('free'));

create function private.notify_member_followers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.space_id is not null or new.deleted_at is not null or new.created_at < now() - interval '5 minutes' then return new; end if;
  if auth.uid() is not null and auth.uid() <> new.author_id then return new; end if;
  insert into public.notifications(user_id, type, actor_id, post_id, message, source_key)
  select follow.follower_id, 'member_post', new.author_id, new.id, 'shared a new profile post.',
    'member-post:' || new.id || ':' || follow.follower_id
  from public.member_follows follow
  where follow.followed_id = new.author_id and follow.notify_posts
    and private.follower_can_read_post(follow.follower_id, new.id)
  on conflict (source_key) do nothing;
  return new;
end;
$$;
revoke all on function private.notify_member_followers() from public, anon, authenticated, service_role;
create trigger notify_member_followers after insert on public.posts
  for each row execute function private.notify_member_followers();
notify pgrst, 'reload schema';
