create table public.organization_entitlements (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  plan_key text not null default 'starter' check (plan_key in ('starter', 'training', 'operations', 'complete')),
  status text not null default 'active' check (status in ('active', 'trialing', 'inactive', 'cancelled', 'past_due')),
  source text not null default 'manual' check (source in ('early_access', 'manual', 'stripe')),
  sponsored_member_limit integer not null default 10 check (sponsored_member_limit between 1 and 10000),
  billing_cycle text check (billing_cycle is null or billing_cycle in ('monthly', 'annual')),
  current_period_end timestamptz,
  stripe_subscription_id text unique,
  stripe_price_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index organization_entitlements_status_idx
  on public.organization_entitlements(status, current_period_end);

alter table public.organization_entitlements enable row level security;
revoke all on public.organization_entitlements from public, anon, authenticated;
grant all on public.organization_entitlements to service_role;

create policy organization_entitlements_service_only
  on public.organization_entitlements for all to service_role
  using (true) with check (true);

insert into public.organization_entitlements (
  organization_id,
  plan_key,
  status,
  source,
  sponsored_member_limit
)
select id, 'complete', 'active', 'early_access', 10
from public.organizations
on conflict (organization_id) do nothing;

create or replace function private.organization_entitlement_active(target_organization uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_entitlements entitlement
    where entitlement.organization_id = target_organization
      and entitlement.status in ('active', 'trialing')
      and (entitlement.current_period_end is null or entitlement.current_period_end > now())
  );
$$;

create or replace function private.organization_has_feature(target_organization uuid, target_feature text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_entitlements entitlement
    where entitlement.organization_id = target_organization
      and entitlement.status in ('active', 'trialing')
      and (entitlement.current_period_end is null or entitlement.current_period_end > now())
      and (
        target_feature = 'starter'
        or (target_feature = 'training' and entitlement.plan_key in ('training', 'complete'))
        or (target_feature = 'operations' and entitlement.plan_key in ('operations', 'complete'))
      )
  );
$$;

create or replace function private.organization_has_paid_owner(target_organization uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.organization_entitlement_active(target_organization)
    or (
      not exists (
        select 1 from public.organization_entitlements entitlement
        where entitlement.organization_id = target_organization
      )
      and exists (
        select 1
        from public.organizations organization
        join public.memberships membership on membership.user_id = organization.billing_owner_id
        where organization.id = target_organization
          and membership.tier in ('community', 'training', 'mentorship')
          and membership.status in ('active', 'trialing')
          and (membership.current_period_end is null or membership.current_period_end > now())
      )
    );
$$;

revoke all on function private.organization_entitlement_active(uuid) from public, anon;
revoke all on function private.organization_has_feature(uuid, text) from public, anon;
grant execute on function private.organization_entitlement_active(uuid) to authenticated, service_role;
grant execute on function private.organization_has_feature(uuid, text) to authenticated, service_role;

drop policy if exists courses_read on public.courses;
create policy courses_read on public.courses for select to authenticated using (
  published and (
    (organization_id is null and private.has_tier(min_tier)) or
    (
      organization_id is not null
      and private.can_access_organization(organization_id)
      and private.organization_has_feature(organization_id, 'training')
    )
  )
);

comment on table public.organization_entitlements is
  'Gathering Place subscription and sponsored-seat entitlement. Personal memberships remain independent.';
comment on column public.organization_entitlements.sponsored_member_limit is
  'Free member accounts sponsored by the Gathering Place owner; the owner does not consume this limit.';

notify pgrst, 'reload schema';
