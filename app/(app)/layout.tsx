import { getCommunitySettings } from '@/lib/community-settings-server'
import { staffRole } from '@/lib/auth/permissions'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Sidebar from '@/components/layout/Sidebar'
import RightPanel from '@/components/layout/RightPanel'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  const { data: membership } = await supabase
    .from('memberships')
    .select('tier, status, current_period_end')
    .eq('user_id', user.id)
    .single()

  if (membership?.status === 'suspended') redirect('/suspended')
  const paidActive = membership && ['active', 'trialing'].includes(membership.status) &&
    (!membership.current_period_end || new Date(membership.current_period_end) > new Date())
  const tier = paidActive ? membership.tier : 'free'

  const { count: unreadCount } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('is_read', false)

  const { data: groups } = await supabase.from('spaces').select('id, slug, name, category').eq('is_active', true).is('organization_id', null).order('sort_order').order('name')

  const settings = await getCommunitySettings()

  const sidebarUser = {
    firstName: profile?.first_name ?? user.email?.split('@')[0] ?? 'Member',
    lastName: profile?.last_name ?? '',
    tier,
    avatarUrl: profile?.avatar_url ?? undefined,
  }

  return (
    <div className="app">
      <Sidebar communityName={settings.community_name} logoUrl={settings.logo_url} platformName={settings.platform_name} platformUrl={settings.platform_url} showPlatformAttribution={settings.show_platform_attribution} featureFlags={settings.feature_flags} groups={groups ?? []} unreadCount={unreadCount ?? 0} user={sidebarUser} isAdmin={staffRole(profile) !== 'member'} />
      <main className="main">
        {children}
      </main>
      <RightPanel userId={user.id} tier={tier} />
    </div>
  )
}
