-- Keep member-facing access explicitly denied. Trusted server code uses service_role.
create policy event_submissions_no_member_read on public.event_submissions
  for select to authenticated using (false);
create policy event_submissions_no_member_insert on public.event_submissions
  for insert to authenticated with check (false);
create policy event_submissions_no_member_update on public.event_submissions
  for update to authenticated using (false) with check (false);
create policy event_submissions_no_member_delete on public.event_submissions
  for delete to authenticated using (false);

create index event_submissions_reviewed_by_idx on public.event_submissions(reviewed_by)
  where reviewed_by is not null;
create index event_submissions_published_event_idx on public.event_submissions(published_event_id)
  where published_event_id is not null;
