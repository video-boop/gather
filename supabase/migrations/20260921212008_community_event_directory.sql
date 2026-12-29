alter table public.events
  add column category text not null default 'technology',
  add column event_format text not null default 'online',
  add column organizer_name text not null default '',
  add column venue_name text,
  add column city text,
  add column region text,
  add column country text,
  add column latitude numeric(9,6),
  add column longitude numeric(9,6),
  add column registration_url text,
  add column image_url text;

alter table public.events
  add constraint events_category_check check (category in ('conference','workshop','meetup','training','festival','worship','film','music','technology','media','arts','other')),
  add constraint events_format_check check (event_format in ('in_person','online','hybrid')),
  add constraint events_organizer_name_check check (char_length(organizer_name) <= 160),
  add constraint events_venue_name_check check (venue_name is null or char_length(venue_name) <= 200),
  add constraint events_city_check check (city is null or char_length(city) <= 120),
  add constraint events_region_check check (region is null or char_length(region) <= 120),
  add constraint events_country_check check (country is null or char_length(country) <= 120),
  add constraint events_latitude_check check (latitude is null or latitude between -90 and 90),
  add constraint events_longitude_check check (longitude is null or longitude between -180 and 180),
  add constraint events_coordinates_check check ((latitude is null) = (longitude is null)),
  add constraint events_registration_url_check check (registration_url is null or (char_length(registration_url) <= 2048 and registration_url ~* '^https://')),
  add constraint events_image_url_check check (image_url is null or (char_length(image_url) <= 2048 and image_url ~* '^https://'));

create index events_public_directory_idx on public.events(scheduled_at, category, event_format)
  where organization_id is null and status in ('upcoming','live');
create index events_public_location_idx on public.events(country, region, city, scheduled_at)
  where organization_id is null and status in ('upcoming','live');

create table public.event_submissions (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 10000),
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 90 check (duration_minutes between 1 and 1440),
  category text not null check (category in ('conference','workshop','meetup','training','festival','worship','film','music','technology','media','arts','other')),
  event_format text not null check (event_format in ('in_person','online','hybrid')),
  organizer_name text not null default '' check (char_length(organizer_name) <= 160),
  venue_name text check (venue_name is null or char_length(venue_name) <= 200),
  city text check (city is null or char_length(city) <= 120),
  region text check (region is null or char_length(region) <= 120),
  country text check (country is null or char_length(country) <= 120),
  latitude numeric(9,6) check (latitude is null or latitude between -90 and 90),
  longitude numeric(9,6) check (longitude is null or longitude between -180 and 180),
  registration_url text check (registration_url is null or (char_length(registration_url) <= 2048 and registration_url ~* '^https://')),
  image_url text check (image_url is null or (char_length(image_url) <= 2048 and image_url ~* '^https://')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 2000),
  published_event_id uuid references public.events(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_submission_coordinates_check check ((latitude is null) = (longitude is null))
);

create index event_submissions_status_idx on public.event_submissions(status, created_at desc);
create index event_submissions_submitter_idx on public.event_submissions(submitted_by, created_at desc);
create unique index event_submissions_pending_duplicate_idx
  on public.event_submissions(submitted_by, lower(title), scheduled_at)
  where status = 'pending';

alter table public.event_submissions enable row level security;
revoke all on public.event_submissions from public, anon, authenticated;
grant all on public.event_submissions to service_role;

create or replace function public.review_event_submission(
  target_submission uuid,
  reviewer uuid,
  decision text,
  note text default null
)
returns table(submission_status text, event_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  proposal public.event_submissions%rowtype;
  created_event uuid;
begin
  if decision not in ('approved','rejected') then raise exception 'Invalid review decision'; end if;
  if note is not null and char_length(note) > 2000 then raise exception 'Review note is too long'; end if;

  select * into proposal from public.event_submissions
    where id = target_submission and status = 'pending' for update;
  if not found then raise exception 'Submission is not pending'; end if;

  if decision = 'approved' then
    insert into public.events (
      title, description, host_id, scheduled_at, duration_minutes, is_free, min_tier, status,
      category, event_format, organizer_name, venue_name, city, region, country,
      latitude, longitude, registration_url, image_url
    ) values (
      proposal.title, proposal.description, proposal.submitted_by, proposal.scheduled_at,
      proposal.duration_minutes, true, 'free', 'upcoming', proposal.category,
      proposal.event_format, proposal.organizer_name, proposal.venue_name, proposal.city,
      proposal.region, proposal.country, proposal.latitude, proposal.longitude,
      proposal.registration_url, proposal.image_url
    ) returning id into created_event;
  end if;

  update public.event_submissions set
    status = decision,
    reviewed_by = reviewer,
    reviewed_at = now(),
    review_note = nullif(trim(note), ''),
    published_event_id = created_event,
    updated_at = now()
  where id = target_submission;

  return query select decision, created_event;
end;
$$;

revoke all on function public.review_event_submission(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_event_submission(uuid, uuid, text, text) to service_role;

notify pgrst, 'reload schema';
