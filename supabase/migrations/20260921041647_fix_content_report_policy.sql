drop policy content_reports_insert_own on public.content_reports;

create policy content_reports_insert_own on public.content_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and private.has_tier('free')
    and status = 'open' and assigned_to is null and resolved_by is null and resolved_at is null and resolution_note is null
    and (
      (comment_id is null and exists (
        select 1 from public.posts post
        where post.id = post_id and post.author_id <> (select auth.uid())
      )) or
      (comment_id is not null and exists (
        select 1 from public.comments comment
        where comment.id = comment_id and comment.post_id = post_id
          and comment.deleted_at is null and comment.author_id <> (select auth.uid())
      ))
    )
  );

notify pgrst, 'reload schema';
