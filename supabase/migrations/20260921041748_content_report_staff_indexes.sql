create index content_reports_assigned_to_idx on public.content_reports(assigned_to) where assigned_to is not null;
create index content_reports_resolved_by_idx on public.content_reports(resolved_by) where resolved_by is not null;
