import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveGatheringPlaceAccess, resolveTeamsAccess } from '@/lib/organizations'

export async function loadTeamsAccess(service: SupabaseClient, userId: string) {
  const [{ data: membership }, { data: entitlement }] = await Promise.all([
    service.from('memberships').select('tier,status,current_period_end').eq('user_id', userId).maybeSingle(),
    service.from('account_feature_entitlements')
      .select('feature_key,status,workspace_limit,member_limit,current_period_end')
      .eq('user_id', userId)
      .eq('feature_key', 'teams')
      .maybeSingle(),
  ])
  return resolveTeamsAccess(membership, entitlement, process.env.TEAMS_ADDON_ENFORCED === 'true')
}

export async function loadGatheringPlaceAccess(service: SupabaseClient, organizationId: string, billingOwnerId: string) {
  const { data: entitlement, error } = await service.from('organization_entitlements')
    .select('plan_key,status,source,sponsored_member_limit,billing_cycle,current_period_end')
    .eq('organization_id', organizationId)
    .maybeSingle()
  if (error) throw new Error('Could not load the Gathering Place subscription.')
  if (entitlement) return resolveGatheringPlaceAccess(entitlement)

  const legacy = await loadTeamsAccess(service, billingOwnerId)
  return resolveGatheringPlaceAccess(legacy.enabled ? {
    plan_key: 'complete',
    status: 'active',
    source: legacy.source,
    sponsored_member_limit: Math.max(1, legacy.memberLimit - 1),
  } : null)
}
