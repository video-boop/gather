'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireOrganizationAccess } from '@/lib/auth/organizations'
import { organizationName, organizationSlug } from '@/lib/organizations'

export async function createOrganizationGroup(form: FormData) {
  const organizationSlugValue = String(form.get('organization_slug') || '')
  const access = await requireOrganizationAccess(organizationSlugValue, ['owner', 'admin'])
  const name = organizationName(form.get('name'))
  const localSlug = organizationSlug(form.get('slug'))
  const description = String(form.get('description') || '').trim()
  const slug = localSlug ? `${access.organization.slug}-${localSlug}` : ''
  if (!name || !localSlug || slug.length > 100 || description.length > 10000) redirect(`/churches/${organizationSlugValue}/groups?error=invalid`)
  const { data: space, error } = await access.service.from('spaces').insert({
    name,
    slug,
    description,
    min_tier: 'free',
    is_active: true,
    category: 'Team',
    sort_order: 100,
    organization_id: access.organization.id,
  }).select('id').single()
  if (error || !space) redirect(`/churches/${organizationSlugValue}/groups?error=${error?.code === '23505' ? 'taken' : 'save'}`)
  const { data: members } = await access.service.from('organization_members').select('user_id').eq('organization_id', access.organization.id)
  if (members?.length) await access.service.from('space_follows').upsert(members.map(member => ({ user_id: member.user_id, space_id: space.id, notification_level: 'all' })), { onConflict: 'user_id,space_id' })
  revalidatePath(`/churches/${organizationSlugValue}/groups`)
  redirect(`/churches/${organizationSlugValue}/groups/${slug}`)
}
