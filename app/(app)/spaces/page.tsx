import { createClient } from '@/lib/supabase/server'
import SpaceDirectory from '@/components/spaces/SpaceDirectory'
import { redirect } from 'next/navigation'
import { TIERS, isTier } from '@/lib/validation'

export const metadata = { title: 'Explore groups' }

export default async function SpacesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')
  const { data: membership, error: membershipError } = await supabase.from('memberships')
    .select('tier, status, current_period_end').eq('user_id', user.id).single()
  if (membershipError) throw new Error('Unable to load your membership. Please try again.')
  if (membership.status === 'suspended') redirect('/suspended')
  const active = ['active', 'trialing'].includes(membership.status) &&
    (!membership.current_period_end || new Date(membership.current_period_end) > new Date())
  const tier = active && isTier(membership.tier) ? membership.tier : 'free'
  const [{ data, error }, { data: follows, error: followError }] = await Promise.all([
    supabase.from('spaces').select('id, slug, name, description, min_tier, category').is('organization_id', null)
      .eq('is_active', true).order('sort_order').order('name'),
    supabase.from('space_follows').select('space_id').eq('user_id', user.id),
  ])

  if (error || followError) throw new Error('Unable to load community groups. Please try again.')

  const available = (data ?? []).filter(space => isTier(space.min_tier) && TIERS.indexOf(space.min_tier) <= TIERS.indexOf(tier))
  return <SpaceDirectory spaces={available} followedIds={(follows ?? []).map(follow => follow.space_id)} />
}
