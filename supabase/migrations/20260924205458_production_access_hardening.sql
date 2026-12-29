-- Suspended accounts must lose team access even through direct authenticated REST.
create or replace function private.is_organization_member(target_organization uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.organization_members member
    join public.memberships membership on membership.user_id = member.user_id
    where member.organization_id = target_organization
      and member.user_id = (select auth.uid())
      and membership.status <> 'suspended'
  );
$$;

-- Qualify the outer row: unqualified post_id resolves to comment.post_id.
drop policy content_reports_insert_own on public.content_reports;
create policy content_reports_insert_own on public.content_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and private.has_tier('free')
    and status = 'open' and assigned_to is null and resolved_by is null and resolved_at is null and resolution_note is null
    and (
      (content_reports.comment_id is null and exists (
        select 1 from public.posts post
        where post.id = content_reports.post_id and post.author_id <> (select auth.uid())
      )) or
      (content_reports.comment_id is not null and exists (
        select 1 from public.comments comment
        where comment.id = content_reports.comment_id
          and comment.post_id = content_reports.post_id
          and comment.deleted_at is null and comment.author_id <> (select auth.uid())
      ))
    )
  );

notify pgrst, 'reload schema';
