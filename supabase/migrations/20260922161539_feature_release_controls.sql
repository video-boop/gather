alter table public.community_settings
  add column if not exists feature_flags jsonb not null default '{
    "groups": true,
    "events": true,
    "courses": true,
    "directory": true,
    "teams": true,
    "scheduled_posts": true
  }'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'community_settings_feature_flags_object'
  ) then
    alter table public.community_settings
      add constraint community_settings_feature_flags_object
      check (
        jsonb_typeof(feature_flags) = 'object'
        and feature_flags ?& array['groups', 'events', 'courses', 'directory', 'teams', 'scheduled_posts']
        and jsonb_typeof(feature_flags -> 'groups') = 'boolean'
        and jsonb_typeof(feature_flags -> 'events') = 'boolean'
        and jsonb_typeof(feature_flags -> 'courses') = 'boolean'
        and jsonb_typeof(feature_flags -> 'directory') = 'boolean'
        and jsonb_typeof(feature_flags -> 'teams') = 'boolean'
        and jsonb_typeof(feature_flags -> 'scheduled_posts') = 'boolean'
      );
  end if;
end $$;

comment on column public.community_settings.feature_flags is
  'Member-facing release controls. Staff may preview disabled modules; these flags are not authorization or billing entitlements.';
