'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { organizationName, organizationSlug } from '@/lib/organizations'
import { loadTeamsAccess } from '@/lib/teams-entitlement'

export async function createOrganization(form: FormData) {
  const name = organizationName(form.get('name'))
  const slug = organizationSlug(form.get('slug'))
  if (!name || !slug) redirect('/churches?error=invalid')
  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect('/')
  const service = createServiceClient()
  const teams = await loadTeamsAccess(service, user.id)
  if (!teams.enabled) redirect('/churches?error=teams')
  const { count: workspaceCount } = await service.from('organizations').select('id', { count: 'exact', head: true }).eq('billing_owner_id', user.id)
  if ((workspaceCount ?? 0) >= teams.workspaceLimit) redirect('/churches?error=limit')
  const { data, error } = await service.from('organizations').insert({ name, slug, billing_owner_id: user.id, created_by: user.id }).select('id').single()
  if (error || !data) redirect(`/churches?error=${error?.code === '23505' ? 'taken' : 'save'}`)
  const { error: memberError } = await service.from('organization_members').insert({ organization_id: data.id, user_id: user.id, role: 'owner' })
  if (memberError) {
    await service.from('organizations').delete().eq('id', data.id)
    redirect('/churches?error=save')
  }
  const { error: entitlementError } = await service.from('organization_entitlements').insert({
    organization_id: data.id,
    plan_key: 'starter',
    status: 'active',
    source: 'early_access',
    sponsored_member_limit: 10,
  })
  if (entitlementError) {
    await service.from('organizations').delete().eq('id', data.id)
    redirect('/churches?error=save')
  }
  const { data: teamFeed, error: feedError } = await service.from('spaces').insert({
    name: 'Team Feed',
    slug: `${slug}-team`,
    description: `Private updates and conversations for ${name}.`,
    min_tier: 'free',
    is_active: true,
    category: 'Team',
    sort_order: 0,
    organization_id: data.id,
  }).select('id').single()
  if (feedError || !teamFeed) {
    await service.from('organizations').delete().eq('id', data.id)
    redirect('/churches?error=save')
  }
  await service.from('space_follows').upsert({ user_id: user.id, space_id: teamFeed.id, notification_level: 'all' }, { onConflict: 'user_id,space_id' })
  redirect(`/churches/${slug}`)
}
