create table public.event_meeting_details (
  event_id uuid primary key references public.events(id) on delete cascade,
  join_url text not null check (char_length(join_url) <= 2048 and join_url ~* '^https?://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.event_meeting_details enable row level security;
revoke all on public.event_meeting_details from public, anon, authenticated;
grant select on public.event_meeting_details to authenticated;
grant all on public.event_meeting_details to service_role;

create policy event_meeting_details_registered_read on public.event_meeting_details for select to authenticated
  using (
    private.has_tier('free') and exists (
      select 1 from public.event_registrations registration
      where registration.event_id = event_meeting_details.event_id
        and registration.user_id = (select auth.uid())
    ) and exists (
      select 1 from public.events e
      where e.id = event_meeting_details.event_id
    )
  );

notify pgrst, 'reload schema';
