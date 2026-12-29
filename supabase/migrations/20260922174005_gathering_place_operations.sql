create table public.organization_service_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  notes text not null default '' check (char_length(notes) <= 10000),
  service_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft', 'ready', 'complete')),
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index organization_service_plans_org_date_idx
  on public.organization_service_plans(organization_id, service_at desc);
create index organization_service_plans_created_by_idx
  on public.organization_service_plans(created_by);
create index organization_service_plans_updated_by_idx
  on public.organization_service_plans(updated_by);

create table public.organization_checklist_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create index organization_checklist_templates_created_by_idx
  on public.organization_checklist_templates(created_by);

create table public.organization_checklist_template_items (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.organization_checklist_templates(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  position integer not null default 0 check (position between 0 and 10000),
  created_at timestamptz not null default now()
);

create index organization_checklist_template_items_template_idx
  on public.organization_checklist_template_items(template_id, position);

create table public.organization_service_tasks (
  id uuid primary key default gen_random_uuid(),
  service_plan_id uuid not null references public.organization_service_plans(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  details text not null default '' check (char_length(details) <= 2000),
  position integer not null default 0 check (position between 0 and 10000),
  assigned_to uuid references auth.users(id) on delete set null,
  due_at timestamptz,
  completed_at timestamptz,
  completed_by uuid references auth.users(id) on delete set null,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((completed_at is null and completed_by is null) or completed_at is not null)
);

create index organization_service_tasks_plan_idx
  on public.organization_service_tasks(service_plan_id, position, created_at);
create index organization_service_tasks_assigned_idx
  on public.organization_service_tasks(assigned_to, completed_at);
create index organization_service_tasks_completed_by_idx
  on public.organization_service_tasks(completed_by);
create index organization_service_tasks_created_by_idx
  on public.organization_service_tasks(created_by);

alter table public.organization_service_plans enable row level security;
alter table public.organization_checklist_templates enable row level security;
alter table public.organization_checklist_template_items enable row level security;
alter table public.organization_service_tasks enable row level security;

revoke all on public.organization_service_plans,
  public.organization_checklist_templates,
  public.organization_checklist_template_items,
  public.organization_service_tasks from public, anon, authenticated;
grant select on public.organization_service_plans,
  public.organization_checklist_templates,
  public.organization_checklist_template_items,
  public.organization_service_tasks to authenticated;
grant all on public.organization_service_plans,
  public.organization_checklist_templates,
  public.organization_checklist_template_items,
  public.organization_service_tasks to service_role;

create policy organization_service_plans_member_read
  on public.organization_service_plans for select to authenticated using (
    private.can_access_organization(organization_id)
    and private.organization_has_feature(organization_id, 'operations')
  );

create policy organization_checklist_templates_member_read
  on public.organization_checklist_templates for select to authenticated using (
    private.can_access_organization(organization_id)
    and private.organization_has_feature(organization_id, 'operations')
  );

create policy organization_checklist_template_items_member_read
  on public.organization_checklist_template_items for select to authenticated using (
    exists (
      select 1 from public.organization_checklist_templates template
      where template.id = template_id
        and private.can_access_organization(template.organization_id)
        and private.organization_has_feature(template.organization_id, 'operations')
    )
  );

create policy organization_service_tasks_member_read
  on public.organization_service_tasks for select to authenticated using (
    exists (
      select 1 from public.organization_service_plans plan
      where plan.id = service_plan_id
        and private.can_access_organization(plan.organization_id)
        and private.organization_has_feature(plan.organization_id, 'operations')
    )
  );

-- Demo content lives in data, not application code, and can be edited with the same tools.
do $$
declare
  demo_organization uuid;
  demo_owner uuid;
  demo_timezone text;
  demo_template uuid;
  demo_plan uuid;
begin
  select id, billing_owner_id, timezone into demo_organization, demo_owner, demo_timezone
  from public.organizations where slug = 'bethel-production';

  if demo_organization is not null and not exists (
    select 1 from public.organization_checklist_templates
    where organization_id = demo_organization and name = 'Pre-Service Production Check'
  ) then
    insert into public.organization_checklist_templates (organization_id, name, description, created_by)
    values (demo_organization, 'Pre-Service Production Check', 'A reusable check before every service goes live.', demo_owner)
    returning id into demo_template;

    insert into public.organization_checklist_template_items (template_id, title, position) values
      (demo_template, 'Confirm patch and signal flow', 10),
      (demo_template, 'Verify stream destinations', 20),
      (demo_template, 'Run audio and camera checks', 30),
      (demo_template, 'Confirm graphics and lyrics', 40),
      (demo_template, 'Start the backup recording', 50);

    insert into public.organization_service_plans (
      organization_id, title, notes, service_at, status, created_by, updated_by
    ) values (
      demo_organization,
      'Sunday Service Production',
      'Demo service plan for the Bethel Production team. Assign the checklist and mark work complete together.',
      (date_trunc('week', now() at time zone demo_timezone) + interval '6 days 9 hours') at time zone demo_timezone,
      'ready',
      demo_owner,
      demo_owner
    ) returning id into demo_plan;

    insert into public.organization_service_tasks (
      service_plan_id, title, position, assigned_to, created_by
    )
    select demo_plan, item.title, item.position, demo_owner, demo_owner
    from public.organization_checklist_template_items item
    where item.template_id = demo_template
    order by item.position;
  end if;
end
$$;

comment on table public.organization_service_plans is
  'Organization-scoped service, rehearsal, and production plans for the Operations add-on.';
comment on table public.organization_checklist_templates is
  'Reusable organization checklists that can be copied into service plans.';

notify pgrst, 'reload schema';
