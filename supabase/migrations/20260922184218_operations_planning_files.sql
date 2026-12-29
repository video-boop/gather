create table public.organization_operations_files (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  service_plan_id uuid references public.organization_service_plans(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  filename text not null check (char_length(trim(filename)) between 1 and 180),
  object_path text not null unique,
  content_type text not null check (content_type in (
    'application/pdf', 'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png', 'image/jpeg'
  )),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index organization_operations_files_org_idx
  on public.organization_operations_files(organization_id, created_at desc);
create index organization_operations_files_plan_idx
  on public.organization_operations_files(service_plan_id);
create index organization_operations_files_uploaded_by_idx
  on public.organization_operations_files(uploaded_by);

alter table public.organization_operations_files enable row level security;
revoke all on public.organization_operations_files from public, anon, authenticated;
grant select on public.organization_operations_files to authenticated;
grant all on public.organization_operations_files to service_role;

create policy organization_operations_files_member_read
  on public.organization_operations_files for select to authenticated using (
    private.can_access_organization(organization_id)
    and private.organization_has_feature(organization_id, 'operations')
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('operations-files', 'operations-files', false, 5242880, array[
  'application/pdf', 'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png', 'image/jpeg'
]) on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = excluded.allowed_mime_types;

-- Only trusted server code uploads and downloads these files after checking membership.
-- No authenticated Storage policy is granted for the bucket.
notify pgrst, 'reload schema';
