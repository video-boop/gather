import { createClient } from '@/lib/supabase/server'
import SettingsForm from './SettingsForm'

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user!.id)
    .single()

  if (profileError || !profile) throw new Error('Could not load your profile. Please refresh and try again.')

  const { data: membership } = await supabase
    .from('memberships')
    .select('tier, billing_cycle, current_period_end, cancel_at_period_end, stripe_subscription_id')
    .eq('user_id', user!.id)
    .single()

  return (
    <>
      <div className="feed-header">
        <h1 className="feed-title">Account <span>Settings</span></h1>
      </div>
      <SettingsForm profile={profile} membership={membership} userEmail={user!.email!} />
    </>
  )
}
