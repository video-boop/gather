import { requireAdmin } from '@/lib/auth/admin'
import { getCommunitySettings } from '@/lib/community-settings-server'
import SettingsEditor from './SettingsEditor'
export default async function AdminSettingsPage() {
 await requireAdmin()
 return <div className="explore-page"><h1>Community settings</h1><p>These details appear on your community’s public and member pages.</p><SettingsEditor initial={await getCommunitySettings()} /></div>
}
