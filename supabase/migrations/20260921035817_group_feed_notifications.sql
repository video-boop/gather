alter table public.space_follows
  add column notification_level text not null default 'highlights',
  add constraint space_follows_notification_level_check check (notification_level in ('all', 'highlights', 'muted'));

grant update (notification_level) on public.space_follows to authenticated;

create policy space_follows_update on public.space_follows for update to authenticated
  using (user_id = (select auth.uid()) and private.has_tier('free'))
  with check (
    user_id = (select auth.uid()) and private.has_tier('free') and
    exists (select 1 from public.spaces where id = space_id)
  );

-- Scheduled publication has no member JWT, so it cannot use the session-bound
-- recipient_can_read_post helper. This private equivalent checks only the
-- recipient's actual membership and the target group's access rules.
create function private.follower_can_read_post(recipient uuid, target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.posts post
    left join public.spaces space on space.id = post.space_id
    join public.memberships membership on membership.user_id = recipient
    where post.id = target
      and post.deleted_at is null
      and membership.status <> 'suspended'
      and (
        post.space_id is null or
        (space.is_active is true and (
          space.min_tier = 'free' or
          (membership.status in ('active', 'trialing') and
            (membership.current_period_end is null or membership.current_period_end > now()) and
            case space.min_tier
              when 'community' then membership.tier in ('community', 'training', 'mentorship')
              when 'training' then membership.tier in ('training', 'mentorship')
              when 'mentorship' then membership.tier = 'mentorship'
              else false
            end)
        ))
      )
  );
$$;

revoke all on function private.follower_can_read_post(uuid, uuid) from public, anon, authenticated, service_role;

-- Deliver one in-app alert per new post to followers whose preference matches.
-- The private definer function is required to inspect followers other than the author;
-- it is not API-callable and verifies post visibility for every recipient.
create function private.notify_space_followers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.deleted_at is not null or new.space_id is null then return new; end if;
  if auth.uid() is not null and auth.uid() <> new.author_id then return new; end if;

  insert into public.notifications(user_id, type, actor_id, post_id, message, source_key)
  select
    follow.user_id,
    'group_post',
    new.author_id,
    new.id,
    'a new post in ' || space.name || '.',
    'group-post:' || new.id || ':' || follow.user_id
  from public.space_follows follow
  join public.profiles author on author.id = new.author_id
  join public.spaces space on space.id = new.space_id
  where follow.space_id = new.space_id
    and follow.user_id <> new.author_id
    and (
      follow.notification_level = 'all' or
      (follow.notification_level = 'highlights' and (author.is_admin is true or author.staff_role in ('admin', 'moderator', 'course_manager')))
    )
    and private.follower_can_read_post(follow.user_id, new.id)
  on conflict (source_key) do nothing;

  return new;
end;
$$;

revoke all on function private.notify_space_followers() from public, anon, authenticated, service_role;

create trigger notify_space_followers
  after insert on public.posts
  for each row execute function private.notify_space_followers();
