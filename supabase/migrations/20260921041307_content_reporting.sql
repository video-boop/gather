create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  reason text not null check (reason in ('spam', 'harassment', 'inappropriate', 'misinformation', 'privacy', 'other')),
  details text check (details is null or char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  assigned_to uuid references auth.users(id) on delete set null,
  resolved_by uuid references auth.users(id) on delete set null,
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 2000),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index content_reports_one_post_report on public.content_reports(reporter_id, post_id) where comment_id is null;
create unique index content_reports_one_comment_report on public.content_reports(reporter_id, comment_id) where comment_id is not null;
create index content_reports_queue_idx on public.content_reports(status, created_at desc);
create index content_reports_post_idx on public.content_reports(post_id);
create index content_reports_comment_idx on public.content_reports(comment_id) where comment_id is not null;

alter table public.content_reports enable row level security;
revoke all on public.content_reports from public, anon, authenticated;
grant select, insert (reporter_id, post_id, comment_id, reason, details) on public.content_reports to authenticated;
grant all on public.content_reports to service_role;

create policy content_reports_read_own on public.content_reports for select to authenticated
  using (reporter_id = (select auth.uid()) and private.has_tier('free'));

create policy content_reports_insert_own on public.content_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and private.has_tier('free')
    and private.recipient_can_read_post((select auth.uid()), post_id)
    and status = 'open' and assigned_to is null and resolved_by is null and resolved_at is null and resolution_note is null
    and (
      (comment_id is null and exists (
        select 1 from public.posts post where post.id = post_id and post.author_id <> (select auth.uid())
      )) or exists (
        select 1 from public.comments comment
        where comment.id = comment_id and comment.post_id = post_id and comment.deleted_at is null and comment.author_id <> (select auth.uid())
      )
    )
  );

-- The API uses this service-only transaction to keep content removal and the
-- report decision in sync. Actor authority is rechecked inside the database.
create function public.moderate_content_report(target_report uuid, actor_user uuid, requested_action text, note text default null)
returns table(report_id uuid, report_status text)
language plpgsql security invoker set search_path = '' as $$
declare report public.content_reports%rowtype; removed integer;
begin
  if requested_action not in ('reviewing', 'resolve', 'dismiss', 'remove') or char_length(coalesce(note, '')) > 2000 then
    raise exception 'Invalid moderation action';
  end if;
  if not exists (
    select 1 from public.profiles profile
    join public.memberships membership on membership.user_id = profile.id
    where profile.id = actor_user and membership.status <> 'suspended'
      and (profile.is_admin is true or profile.staff_role = 'moderator')
  ) then raise exception 'Moderator required'; end if;

  select * into report from public.content_reports where id = target_report for update;
  if not found or report.status in ('resolved', 'dismissed') then raise exception 'Report unavailable'; end if;

  if requested_action = 'remove' then
    if report.comment_id is not null then
      update public.comments set deleted_at = now() where id = report.comment_id and deleted_at is null;
      get diagnostics removed = row_count;
      if removed = 1 then update public.posts set comment_count = greatest(0, coalesce(comment_count, 0) - 1) where id = report.post_id; end if;
    else
      update public.posts set deleted_at = now() where id = report.post_id and deleted_at is null;
    end if;
  end if;

  if requested_action = 'reviewing' then
    update public.content_reports set status = 'reviewing', assigned_to = actor_user, updated_at = now()
      where id = target_report returning id, status into report_id, report_status;
  else
    update public.content_reports set
      status = case when requested_action = 'dismiss' then 'dismissed' else 'resolved' end,
      assigned_to = coalesce(assigned_to, actor_user), resolved_by = actor_user,
      resolution_note = nullif(note, ''), resolved_at = now(), updated_at = now()
      where id = target_report returning id, status into report_id, report_status;
  end if;
  return next;
end;
$$;

revoke all on function public.moderate_content_report(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.moderate_content_report(uuid, uuid, text, text) to service_role;

notify pgrst, 'reload schema';
