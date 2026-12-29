alter table public.organizations
  add column logo_url text,
  add column cover_url text,
  add column brand_color text not null default '#6446e8',
  add column timezone text not null default 'America/Los_Angeles',
  add column default_meeting_provider text not null default 'google_meet';

alter table public.organizations
  add constraint organizations_logo_url_check check (logo_url is null or (char_length(logo_url) <= 2048 and logo_url ~ '^https://')),
  add constraint organizations_cover_url_check check (cover_url is null or (char_length(cover_url) <= 2048 and cover_url ~ '^https://')),
  add constraint organizations_brand_color_check check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  add constraint organizations_timezone_check check (char_length(timezone) between 1 and 80),
  add constraint organizations_meeting_provider_check check (default_meeting_provider in ('google_meet', 'zoom', 'other'));

alter table public.organization_invitations
  add column invitee_name text,
  add column invitee_email text;

alter table public.organization_invitations
  add constraint organization_invitations_name_check check (invitee_name is null or char_length(trim(invitee_name)) between 1 and 120),
  add constraint organization_invitations_email_check check (invitee_email is null or (char_length(invitee_email) <= 320 and invitee_email = lower(invitee_email)));

create index organization_invitations_email_idx
  on public.organization_invitations (organization_id, invitee_email, created_at desc)
  where invitee_email is not null;

create table public.account_feature_entitlements (
  user_id uuid not null references auth.users(id) on delete cascade,
  feature_key text not null check (feature_key ~ '^[a-z][a-z0-9_-]{1,49}$'),
  status text not null default 'active' check (status in ('active', 'trialing', 'inactive', 'cancelled')),
  source text not null default 'manual' check (source in ('membership', 'addon', 'manual')),
  workspace_limit integer not null default 1 check (workspace_limit between 1 and 100),
  member_limit integer not null default 25 check (member_limit between 1 and 10000),
  current_period_end timestamptz,
  stripe_subscription_item_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, feature_key)
);

alter table public.account_feature_entitlements enable row level security;
revoke all on public.account_feature_entitlements from public, anon, authenticated;
grant all on public.account_feature_entitlements to service_role;
create policy account_feature_entitlements_service_only
  on public.account_feature_entitlements for all to service_role
  using (true) with check (true);

create policy staff_role_audit_service_only
  on public.staff_role_audit for all to service_role
  using (true) with check (true);

notify pgrst, 'reload schema';
