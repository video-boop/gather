'use server'

import { createHash } from 'node:crypto'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { loadGatheringPlaceAccess } from '@/lib/teams-entitlement'

export async function acceptOrganizationInvitation(form: FormData) {
  const token = String(form.get('token') || '')
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) redirect('/?error=invite')
  const hash = createHash('sha256').update(token).digest('hex')
  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect(`/?next=${encodeURIComponent(`/church-invite/${token}`)}`)
  const service = createServiceClient()
  const { data: membership, error: membershipError } = await service.from('memberships')
    .select('status').eq('user_id', user.id).maybeSingle()
  if (membershipError || !membership) redirect(`/church-invite/${token}?error=unavailable`)
  if (membership.status === 'suspended') redirect('/suspended')
  const { data: invitation } = await service.from('organization_invitations').select('id,organization_id,role,invitee_email,expires_at,accepted_at,revoked_at').eq('token_hash', hash).maybeSingle()
  if (!invitation || invitation.accepted_at || invitation.revoked_at || new Date(invitation.expires_at) <= new Date()) redirect(`/church-invite/${token}?error=unavailable`)
  if (invitation.invitee_email && user.email?.trim().toLowerCase() !== invitation.invitee_email) redirect(`/church-invite/${token}?error=email`)
  const { data: organization } = await service.from('organizations').select('slug,billing_owner_id').eq('id', invitation.organization_id).maybeSingle()
  if (!organization) redirect(`/church-invite/${token}?error=unavailable`)
  const teams = await loadGatheringPlaceAccess(service, invitation.organization_id, organization.billing_owner_id)
  if (!teams.enabled) redirect(`/church-invite/${token}?error=unavailable`)
  const [{ count: memberCount, error: countError }, { data: existingMember, error: memberError }] = await Promise.all([
    service.from('organization_members').select('user_id', { count: 'exact', head: true }).eq('organization_id', invitation.organization_id).neq('user_id', organization.billing_owner_id),
    service.from('organization_members').select('user_id').eq('organization_id', invitation.organization_id).eq('user_id', user.id).maybeSingle(),
  ])
  if (countError || memberError || memberCount === null) redirect(`/church-invite/${token}?error=unavailable`)
  if (!existingMember && (memberCount ?? 0) >= teams.sponsoredMemberLimit) redirect(`/church-invite/${token}?error=full`)
  const { data: claimed } = await service.from('organization_invitations').update({ accepted_by: user.id, accepted_at: new Date().toISOString() }).eq('id', invitation.id).is('accepted_at', null).is('revoked_at', null).select('id').maybeSingle()
  if (!claimed) redirect(`/church-invite/${token}?error=unavailable`)
  const { error } = await service.from('organization_members').upsert({ organization_id: invitation.organization_id, user_id: user.id, role: invitation.role }, { onConflict: 'organization_id,user_id', ignoreDuplicates: true })
  if (error) {
    await service.from('organization_invitations').update({ accepted_by: null, accepted_at: null }).eq('id', invitation.id).eq('accepted_by', user.id)
    redirect(`/church-invite/${token}?error=unavailable`)
  }
  const { data: spaces } = await service.from('spaces').select('id').eq('organization_id', invitation.organization_id).eq('is_active', true)
  if (spaces?.length) await service.from('space_follows').upsert(spaces.map(space => ({ user_id: user.id, space_id: space.id, notification_level: 'all' })), { onConflict: 'user_id,space_id' })
  redirect(`/churches/${organization.slug}`)
}
