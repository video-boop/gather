export const ORGANIZATION_ROLES = ['owner', 'admin', 'trainer', 'member'] as const
export type OrganizationRole = typeof ORGANIZATION_ROLES[number]

export const GATHERING_PLACE_PLAN_KEYS = ['starter', 'training', 'operations', 'complete'] as const
export type GatheringPlacePlanKey = typeof GATHERING_PLACE_PLAN_KEYS[number]
export const GATHERING_PLACE_STATUSES = ['active', 'trialing', 'inactive', 'cancelled', 'past_due'] as const
export type GatheringPlaceStatus = typeof GATHERING_PLACE_STATUSES[number]

export const GATHERING_PLACE_PLANS: Record<GatheringPlacePlanKey, {
  name: string
  monthlyPrice: number
  training: boolean
  operations: boolean
}> = {
  starter: { name: 'Starter', monthlyPrice: 19, training: false, operations: false },
  training: { name: 'Starter + Training', monthlyPrice: 39, training: true, operations: false },
  operations: { name: 'Starter + Operations', monthlyPrice: 39, training: false, operations: true },
  complete: { name: 'Complete', monthlyPrice: 59, training: true, operations: true },
}

export const MEETING_PROVIDERS = ['google_meet', 'zoom', 'other'] as const
export type MeetingProvider = typeof MEETING_PROVIDERS[number]

export type TeamsEntitlement = {
  feature_key?: string
  status?: string
  workspace_limit?: number
  member_limit?: number
  current_period_end?: string | null
} | null

export type OrganizationEntitlement = {
  plan_key?: string
  status?: string
  source?: string
  sponsored_member_limit?: number
  billing_cycle?: string | null
  current_period_end?: string | null
} | null

export function isOrganizationRole(value: unknown): value is OrganizationRole {
  return typeof value === 'string' && ORGANIZATION_ROLES.includes(value as OrganizationRole)
}

export function isGatheringPlacePlanKey(value: unknown): value is GatheringPlacePlanKey {
  return typeof value === 'string' && GATHERING_PLACE_PLAN_KEYS.includes(value as GatheringPlacePlanKey)
}

export function isGatheringPlaceStatus(value: unknown): value is GatheringPlaceStatus {
  return typeof value === 'string' && GATHERING_PLACE_STATUSES.includes(value as GatheringPlaceStatus)
}

export function canManageOrganization(role: OrganizationRole) {
  return role === 'owner' || role === 'admin'
}

export function canManageOrganizationTraining(role: OrganizationRole) {
  return canManageOrganization(role) || role === 'trainer'
}

export function organizationSlug(value: unknown) {
  if (typeof value !== 'string') return null
  const slug = value.trim().toLowerCase()
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80 ? slug : null
}

export function organizationName(value: unknown) {
  if (typeof value !== 'string') return null
  const name = value.trim()
  return name.length >= 2 && name.length <= 120 ? name : null
}

export function organizationDescription(value: unknown) {
  if (typeof value !== 'string') return null
  const description = value.trim()
  return description.length <= 2000 ? description : null
}

export function organizationBrandColor(value: unknown) {
  if (typeof value !== 'string') return null
  const color = value.trim()
  return /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : null
}

export function organizationTimezone(value: unknown) {
  if (typeof value !== 'string' || value.length > 80) return null
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format()
    return value
  } catch {
    return null
  }
}

export function organizationMeetingProvider(value: unknown): MeetingProvider | null {
  return typeof value === 'string' && MEETING_PROVIDERS.includes(value as MeetingProvider) ? value as MeetingProvider : null
}

export function organizationImageUrl(value: unknown) {
  if (value === '' || value == null) return null
  if (typeof value !== 'string' || value.length > 2048) return undefined
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return undefined
    return url.toString()
  } catch {
    return undefined
  }
}

export function invitationName(value: unknown) {
  if (value === '' || value == null) return null
  if (typeof value !== 'string') return undefined
  const name = value.trim()
  return name.length >= 1 && name.length <= 120 ? name : undefined
}

export function invitationEmail(value: unknown) {
  if (value === '' || value == null) return null
  if (typeof value !== 'string') return undefined
  const email = value.trim().toLowerCase()
  return email.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined
}

export function isActivePaidMembership(membership: { tier?: string; status?: string; current_period_end?: string | null } | null) {
  if (!membership || !['community', 'training', 'mentorship'].includes(membership.tier ?? '')) return false
  if (!['active', 'trialing'].includes(membership.status ?? '')) return false
  return !membership.current_period_end || new Date(membership.current_period_end) > new Date()
}

export function resolveTeamsAccess(
  membership: { tier?: string; status?: string; current_period_end?: string | null } | null,
  entitlement: TeamsEntitlement,
  enforceAddOn = false,
) {
  if (membership?.status === 'suspended') return { enabled: false, source: 'none' as const, workspaceLimit: 0, memberLimit: 0 }
  const explicit = entitlement?.feature_key === 'teams' && ['active', 'trialing'].includes(entitlement.status ?? '') &&
    (!entitlement.current_period_end || new Date(entitlement.current_period_end) > new Date())
  const included = !enforceAddOn && isActivePaidMembership(membership)
  return {
    enabled: explicit || included,
    source: explicit ? 'entitlement' as const : included ? 'included' as const : 'none' as const,
    workspaceLimit: explicit ? Math.max(1, entitlement?.workspace_limit ?? 1) : included ? 1 : 0,
    memberLimit: explicit ? Math.max(1, entitlement?.member_limit ?? 25) : included ? 25 : 0,
  }
}

export function resolveGatheringPlaceAccess(entitlement: OrganizationEntitlement) {
  const planKey = isGatheringPlacePlanKey(entitlement?.plan_key) ? entitlement.plan_key : 'starter'
  const status = isGatheringPlaceStatus(entitlement?.status) ? entitlement.status : 'inactive'
  const active = ['active', 'trialing'].includes(status) &&
    (!entitlement?.current_period_end || new Date(entitlement.current_period_end) > new Date())
  const sponsoredMemberLimit = Math.max(1, Math.floor(entitlement?.sponsored_member_limit ?? 10))
  const plan = GATHERING_PLACE_PLANS[planKey]
  return {
    enabled: active,
    source: entitlement?.source ?? 'none',
    planKey,
    planName: plan.name,
    status,
    sponsoredMemberLimit,
    memberLimit: sponsoredMemberLimit + 1,
    workspaceLimit: 1,
    monthlyPrice: plan.monthlyPrice,
    features: {
      starter: active,
      training: active && plan.training,
      operations: active && plan.operations,
    },
  }
}
