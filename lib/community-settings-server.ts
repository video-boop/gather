import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { defaultSettings, type CommunitySettings } from '@/lib/community-settings'
import { parseFeatureFlags } from '@/lib/feature-flags'
export async function getCommunitySettings(): Promise<CommunitySettings> {
 const db = await createClient()
 const { data, error } = await db.from('community_settings').select('community_name,tagline,welcome_text,guidelines,contact_email,logo_url,platform_name,platform_url,show_platform_attribution,feature_flags').eq('id',true).single()
 if (error && !['42P01','PGRST205'].includes(error.code)) throw new Error('Could not load community settings.')
 return data ? { ...data, feature_flags: parseFeatureFlags(data.feature_flags) } : defaultSettings
}
