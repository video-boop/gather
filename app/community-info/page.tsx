import Link from 'next/link'
import { getCommunitySettings } from '@/lib/community-settings-server'
import PlatformAttribution from '@/components/PlatformAttribution'
export default async function CommunityInfoPage() {
 const settings = await getCommunitySettings()
 return <main style={{ maxWidth: 800, margin: '60px auto', padding: 24 }}><Link href="/">← Community home</Link><h1>{settings.community_name}</h1><p>{settings.tagline}</p><section style={{ marginTop: 32 }}><h2>Community guidelines</h2><p style={{ whiteSpace: 'pre-wrap' }}>{settings.guidelines || 'Community guidelines will be published here.'}</p></section>{settings.contact_email && <section style={{ marginTop: 24 }}><h2>Contact us</h2><a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a></section>}<PlatformAttribution communityName={settings.community_name} platformName={settings.platform_name} platformUrl={settings.platform_url} visible={settings.show_platform_attribution} /></main>
}
