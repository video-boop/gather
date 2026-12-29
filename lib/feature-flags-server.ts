import 'server-only'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { staffRole } from '@/lib/auth/permissions'
import { getCommunitySettings } from '@/lib/community-settings-server'
import type { FeatureKey } from '@/lib/feature-flags'

export async function requireReleasedFeature(key: FeatureKey) {
  const settings = await getCommunitySettings()
  if (settings.feature_flags[key]) return { preview: false }

  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) redirect('/')
  const { data: profile } = await db.from('profiles').select('is_admin,staff_role').eq('id', user.id).single()
  if (staffRole(profile) === 'member') redirect('/dashboard?feature=unavailable')

  return { preview: true }
}
