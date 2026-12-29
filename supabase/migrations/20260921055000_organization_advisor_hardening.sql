create policy organization_invitations_service_only on public.organization_invitations
  for all to authenticated using (false) with check (false);

create index organizations_billing_owner_idx on public.organizations(billing_owner_id);
create index organizations_created_by_idx on public.organizations(created_by);
create index organization_invitations_created_by_idx on public.organization_invitations(created_by);
create index organization_invitations_accepted_by_idx on public.organization_invitations(accepted_by)
  where accepted_by is not null;
