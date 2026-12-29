import 'server-only'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { type OrganizationRole } from '@/lib/organizations'
import { loadGatheringPlaceAccess } from '@/lib/teams-entitlement'

export async function getOrganizationAccess(slug: string, allowedRoles?: OrganizationRole[]) {
  const auth = await createClient()
  const { data: { user }, error } = await auth.auth.getUser()
  if (error || !user) return null
  const service = createServiceClient()
  // Service-role queries bypass RLS, so check the requesting member here too.
  const { data: membership, error: membershipError } = await service.from('memberships')
    .select('status').eq('user_id', user.id).maybeSingle()
  if (membershipError || !membership || membership.status === 'suspended') return null
  const { data: organization } = await service.from('organizations')
    .select('id,name,slug,description,billing_owner_id,logo_url,cover_url,brand_color,timezone,default_meeting_provider')
    .eq('slug', slug)
    .maybeSingle()
  if (!organization) return null
  const { data: member } = await service.from('organization_members')
    .select('role')
    .eq('organization_id', organization.id)
    .eq('user_id', user.id)
    .maybeSingle()
  if (!member || (allowedRoles && !allowedRoles.includes(member.role as OrganizationRole))) return null
  const teams = await loadGatheringPlaceAccess(service, organization.id, organization.billing_owner_id)
  return {
    user,
    service,
    organization,
    role: member.role as OrganizationRole,
    teams,
    paid: teams.enabled,
  }
}

export async function requireOrganizationAccess(slug: string, allowedRoles?: OrganizationRole[]) {
  const access = await getOrganizationAccess(slug, allowedRoles)
  if (!access) redirect('/churches')
  if (!access.teams.enabled) redirect('/upgrade?feature=teams')
  return access
}

export async function requireOrganizationFeatureAccess(
  slug: string,
  feature: 'training' | 'operations',
  allowedRoles?: OrganizationRole[],
) {
  const access = await requireOrganizationAccess(slug, allowedRoles)
  if (!access.teams.features[feature]) redirect(`/churches/${slug}/settings?upgrade=${feature}`)
  return access
}
