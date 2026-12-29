alter table public.events
  add column starts_on date,
  add column ends_on date,
  add column event_timezone text,
  add constraint events_date_range_check check (
    (starts_on is null and ends_on is null and event_timezone is null)
    or (starts_on is not null and ends_on is not null and event_timezone is not null and ends_on >= starts_on)
  );
comment on column public.events.starts_on is 'Organizer-local calendar date; when set, do not display scheduled_at as an announced start time.';
comment on column public.events.ends_on is 'Inclusive last organizer-local calendar date.';
