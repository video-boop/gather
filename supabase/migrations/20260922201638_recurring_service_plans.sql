alter table public.organization_service_plans
  add constraint organization_service_plans_id_org_unique unique (id, organization_id);

create table public.organization_service_recurrences (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  source_plan_id uuid not null,
  starts_at timestamptz not null,
  timezone text not null,
  active boolean not null default true,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, source_plan_id),
  foreign key (source_plan_id, organization_id)
    references public.organization_service_plans(id, organization_id) on delete cascade
);

create index organization_service_recurrences_active_idx
  on public.organization_service_recurrences(active, organization_id) where active;
create index organization_service_recurrences_created_by_idx
  on public.organization_service_recurrences(created_by);

alter table public.organization_service_plans
  add column recurrence_id uuid references public.organization_service_recurrences(id) on delete set null,
  add column occurrence_index integer check (occurrence_index is null or occurrence_index >= 0),
  add constraint organization_service_plans_recurrence_unique unique (recurrence_id, occurrence_index);

create index organization_service_plans_recurrence_idx
  on public.organization_service_plans(recurrence_id) where recurrence_id is not null;

alter table public.organization_service_recurrences enable row level security;
revoke all on public.organization_service_recurrences from public, anon, authenticated;
grant select on public.organization_service_recurrences to authenticated;
grant all on public.organization_service_recurrences to service_role;

create policy organization_service_recurrences_member_read
  on public.organization_service_recurrences for select to authenticated using (
    private.can_access_organization(organization_id)
    and private.organization_has_feature(organization_id, 'operations')
  );

-- The function is private and callable only by its owner. The service-role-only
-- trigger generates the first window immediately; pg_cron replenishes it daily.
create function private.generate_recurring_service_plans(target_recurrence uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  rule record;
  base_local timestamp;
  local_service timestamp;
  service_instant timestamptz;
  first_index integer;
  item_index integer;
  generated_plan uuid;
  generated_count integer := 0;
begin
  for rule in
    select recurrence.*, source.title, source.notes, source.service_at as source_service_at
    from public.organization_service_recurrences recurrence
    join public.organization_service_plans source
      on source.id = recurrence.source_plan_id
     and source.organization_id = recurrence.organization_id
    where recurrence.active
      and (target_recurrence is null or recurrence.id = target_recurrence)
      and private.organization_has_feature(recurrence.organization_id, 'operations')
  loop
    base_local := rule.starts_at at time zone rule.timezone;
    first_index := greatest(0, floor(((now() at time zone rule.timezone)::date - base_local::date)::numeric / 7)::integer);

    for item_index in first_index..first_index + 5 loop
      local_service := base_local + item_index * interval '7 days';
      service_instant := local_service at time zone rule.timezone;
      if service_instant < now() or service_instant > now() + interval '28 days' then
        continue;
      end if;

      generated_plan := null;
      insert into public.organization_service_plans (
        organization_id, title, notes, service_at, status, created_by, updated_by,
        recurrence_id, occurrence_index
      ) values (
        rule.organization_id, rule.title, rule.notes, service_instant, 'draft',
        rule.created_by, rule.created_by, rule.id, item_index
      ) on conflict on constraint organization_service_plans_recurrence_unique do nothing
      returning id into generated_plan;

      if generated_plan is not null then
        insert into public.organization_service_tasks (
          service_plan_id, title, details, position, assigned_to, due_at, created_by
        )
        select generated_plan, task.title, task.details, task.position,
          case when exists (
            select 1 from public.organization_members member
            where member.organization_id = rule.organization_id
              and member.user_id = task.assigned_to
          ) then task.assigned_to else null end,
          case when task.due_at is null then null else
            ((task.due_at at time zone rule.timezone)
              + (local_service - (rule.source_service_at at time zone rule.timezone)))
              at time zone rule.timezone
          end,
          rule.created_by
        from public.organization_service_tasks task
        where task.service_plan_id = rule.source_plan_id;
        generated_count := generated_count + 1;
      end if;
    end loop;
  end loop;
  return generated_count;
end;
$$;

revoke all on function private.generate_recurring_service_plans(uuid)
  from public, anon, authenticated, service_role;

create function private.generate_recurrence_on_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.active then
    perform private.generate_recurring_service_plans(new.id);
  end if;
  return new;
end;
$$;

revoke all on function private.generate_recurrence_on_change()
  from public, anon, authenticated, service_role;

create trigger generate_recurrence_on_change
  after insert or update of active on public.organization_service_recurrences
  for each row execute function private.generate_recurrence_on_change();

select cron.schedule(
  'generate-recurring-service-plans',
  '0 6 * * *',
  'select private.generate_recurring_service_plans();'
);

comment on table public.organization_service_recurrences is
  'Weekly, organization-scoped service plan rules. Generated plans are idempotent and remain when a rule is paused or removed.';

notify pgrst, 'reload schema';
