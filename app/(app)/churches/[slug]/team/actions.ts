'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireOrganizationAccess } from '@/lib/auth/organizations'
import { isOrganizationRole } from '@/lib/organizations'
import { isUuid } from '@/lib/validation'

export async function updateOrganizationMemberRole(form: FormData) {
  const slug = String(form.get('slug') || '')
  const targetId = String(form.get('user_id') || '')
  const nextRole = form.get('role')
  const access = await requireOrganizationAccess(slug, ['owner', 'admin'])
  if (!isUuid(targetId) || !isOrganizationRole(nextRole)) redirect(`/churches/${slug}/team?error=invalid`)
  const { data: target } = await access.service.from('organization_members').select('role').eq('organization_id', access.organization.id).eq('user_id', targetId).maybeSingle()
  if (!target) redirect(`/churches/${slug}/team?error=invalid`)
  if (nextRole === 'owner' && access.role !== 'owner') redirect(`/churches/${slug}/team?error=forbidden`)
  if (target.role === 'owner') {
    if (access.role !== 'owner' || targetId === access.user.id) redirect(`/churches/${slug}/team?error=owner`)
    const { count } = await access.service.from('organization_members').select('user_id', { count: 'exact', head: true }).eq('organization_id', access.organization.id).eq('role', 'owner')
    if ((count ?? 0) <= 1) redirect(`/churches/${slug}/team?error=owner`)
  }
  const { error } = await access.service.from('organization_members').update({ role: nextRole }).eq('organization_id', access.organization.id).eq('user_id', targetId)
  if (error) redirect(`/churches/${slug}/team?error=save`)
  revalidatePath(`/churches/${slug}/team`)
  redirect(`/churches/${slug}/team?saved=1`)
}

export async function revokeOrganizationInvitation(form: FormData) {
  const slug = String(form.get('slug') || '')
  const invitationId = String(form.get('invitation_id') || '')
  const access = await requireOrganizationAccess(slug, ['owner', 'admin'])
  if (!isUuid(invitationId)) redirect(`/churches/${slug}/team?error=invalid`)
  const { error } = await access.service.from('organization_invitations')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', invitationId)
    .eq('organization_id', access.organization.id)
    .is('accepted_at', null)
    .is('revoked_at', null)
  if (error) redirect(`/churches/${slug}/team?error=revoke`)
  revalidatePath(`/churches/${slug}/team`)
  redirect(`/churches/${slug}/team?saved=revoked`)
}

export async function removeOrganizationMember(form: FormData) {
  const slug = String(form.get('slug') || '')
  const targetId = String(form.get('user_id') || '')
  const access = await requireOrganizationAccess(slug, ['owner', 'admin'])
  if (!isUuid(targetId) || targetId === access.user.id) redirect(`/churches/${slug}/team?error=remove`)
  const { data: target } = await access.service.from('organization_members').select('role')
    .eq('organization_id', access.organization.id).eq('user_id', targetId).maybeSingle()
  if (!target || target.role === 'owner') redirect(`/churches/${slug}/team?error=remove`)
  const { data: spaces } = await access.service.from('spaces').select('id').eq('organization_id', access.organization.id)
  if (spaces?.length) await access.service.from('space_follows').delete().eq('user_id', targetId).in('space_id', spaces.map(space => space.id))
  await access.service.from('training_assignments').delete().eq('organization_id', access.organization.id).eq('user_id', targetId)
  const { error } = await access.service.from('organization_members').delete().eq('organization_id', access.organization.id).eq('user_id', targetId)
  if (error) redirect(`/churches/${slug}/team?error=remove`)
  revalidatePath(`/churches/${slug}/team`)
  revalidatePath(`/churches/${slug}`)
  redirect(`/churches/${slug}/team?saved=removed`)
}
