create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 80),
  description text not null default '' check (char_length(description) <= 2000),
  billing_owner_id uuid not null references auth.users(id) on delete restrict,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'trainer', 'member')),
  joined_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  role text not null default 'member' check (role in ('admin', 'trainer', 'member')),
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index organization_members_user_idx on public.organization_members(user_id);
create index organization_invitations_org_idx on public.organization_invitations(organization_id, created_at desc);

alter table public.spaces add column organization_id uuid references public.organizations(id) on delete cascade;
alter table public.courses add column organization_id uuid references public.organizations(id) on delete cascade;
alter table public.events add column organization_id uuid references public.organizations(id) on delete cascade;
create index spaces_organization_idx on public.spaces(organization_id);
create index courses_organization_idx on public.courses(organization_id);
create index events_organization_idx on public.events(organization_id);

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_invitations enable row level security;

revoke all on public.organizations, public.organization_members, public.organization_invitations from public, anon, authenticated;
grant select on public.organizations, public.organization_members to authenticated;
grant all on public.organizations, public.organization_members, public.organization_invitations to service_role;

create or replace function private.is_organization_member(target_organization uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.organization_members member
    where member.organization_id = target_organization
      and member.user_id = (select auth.uid())
  );
$$;

create or replace function private.organization_has_paid_owner(target_organization uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organizations organization
    join public.memberships membership on membership.user_id = organization.billing_owner_id
    where organization.id = target_organization
      and membership.tier in ('community', 'training', 'mentorship')
      and membership.status in ('active', 'trialing')
      and (membership.current_period_end is null or membership.current_period_end > now())
  );
$$;

create or replace function private.can_access_organization(target_organization uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_organization_member(target_organization)
    and private.organization_has_paid_owner(target_organization);
$$;

revoke all on function private.is_organization_member(uuid) from public, anon;
revoke all on function private.organization_has_paid_owner(uuid) from public, anon;
revoke all on function private.can_access_organization(uuid) from public, anon;
grant execute on function private.is_organization_member(uuid) to authenticated, service_role;
grant execute on function private.organization_has_paid_owner(uuid) to authenticated, service_role;
grant execute on function private.can_access_organization(uuid) to authenticated, service_role;

create policy organizations_member_read on public.organizations for select to authenticated
  using (private.is_organization_member(id));
create policy organization_members_member_read on public.organization_members for select to authenticated
  using (private.is_organization_member(organization_id));

create or replace function public.create_organization(organization_name text, organization_slug text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  new_organization uuid;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if char_length(trim(organization_name)) not between 2 and 120 then raise exception 'Invalid organization name'; end if;
  if organization_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' or char_length(organization_slug) > 80 then raise exception 'Invalid organization URL'; end if;
  if not exists (
    select 1 from public.memberships membership
    where membership.user_id = actor
      and membership.tier in ('community', 'training', 'mentorship')
      and membership.status in ('active', 'trialing')
      and (membership.current_period_end is null or membership.current_period_end > now())
  ) then raise exception 'Paid membership required'; end if;

  insert into public.organizations (name, slug, billing_owner_id, created_by)
  values (trim(organization_name), organization_slug, actor, actor)
  returning id into new_organization;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_organization, actor, 'owner');

  return new_organization;
end;
$$;

revoke all on function public.create_organization(text, text) from public, anon;
grant execute on function public.create_organization(text, text) to authenticated;

create or replace function public.accept_organization_invitation(invitation_token_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  invitation public.organization_invitations%rowtype;
  organization_slug text;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  select * into invitation
  from public.organization_invitations
  where token_hash = invitation_token_hash
    and accepted_at is null
    and revoked_at is null
    and expires_at > now()
  for update;
  if invitation.id is null then raise exception 'Invitation unavailable'; end if;
  if not private.organization_has_paid_owner(invitation.organization_id) then raise exception 'Workspace unavailable'; end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (invitation.organization_id, actor, invitation.role)
  on conflict (organization_id, user_id) do nothing;

  update public.organization_invitations
  set accepted_by = actor, accepted_at = now()
  where id = invitation.id;

  select slug into organization_slug from public.organizations where id = invitation.organization_id;
  return organization_slug;
end;
$$;

revoke all on function public.accept_organization_invitation(text) from public, anon;
grant execute on function public.accept_organization_invitation(text) to authenticated;

drop policy if exists spaces_read on public.spaces;
create policy spaces_read on public.spaces for select to authenticated using (
  is_active is true and (
    (organization_id is null and private.has_tier(min_tier)) or
    (organization_id is not null and private.can_access_organization(organization_id))
  )
);

drop policy if exists courses_read on public.courses;
create policy courses_read on public.courses for select to authenticated using (
  published and (
    (organization_id is null and private.has_tier(min_tier)) or
    (organization_id is not null and private.can_access_organization(organization_id))
  )
);

drop policy if exists events_read on public.events;
create policy events_read on public.events for select to authenticated using (
  (
    (organization_id is null and private.has_tier(case when is_free is true then 'free' when min_tier = 'free' then 'community' else min_tier end)) or
    (organization_id is not null and private.can_access_organization(organization_id))
  ) and (status <> 'ended' or replay_expires_at is null or replay_expires_at > now() or private.has_tier('community'))
);

notify pgrst, 'reload schema';
