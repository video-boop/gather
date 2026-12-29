import { defaultFeatureFlags, parseFeatureFlags } from './feature-flags.ts'

export const defaultSettings = {
 community_name: 'Gather Community',
 tagline: 'A home for your community.',
 welcome_text: '',
 guidelines: '',
 contact_email: '',
 logo_url: '',
 platform_name: 'Gather',
 platform_url: '',
 show_platform_attribution: true,
 feature_flags: defaultFeatureFlags,
}
export type CommunitySettings = typeof defaultSettings
export function parseSettings(value: unknown): CommunitySettings {
 if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid settings.')
 const input = value as Record<string, unknown>
 const output = { ...defaultSettings }
 for (const [key, limit] of Object.entries({ community_name:100, tagline:250, welcome_text:5000, guidelines:20000, contact_email:254, logo_url:2048, platform_name:100, platform_url:2048 })) {
   if (typeof input[key] !== 'string' || input[key].length > limit) throw new Error(`Check ${key.replaceAll('_', ' ')}.`)
   const target = key as Exclude<keyof CommunitySettings, 'show_platform_attribution' | 'feature_flags'>
   output[target] = input[key].trim()
 }
 if (!output.community_name) throw new Error('Enter a community name.')
 if (!output.platform_name) throw new Error('Enter a platform name.')
 if (typeof input.show_platform_attribution !== 'boolean') throw new Error('Check platform attribution visibility.')
 output.show_platform_attribution = input.show_platform_attribution
 output.feature_flags = parseFeatureFlags(input.feature_flags)
 if (output.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(output.contact_email)) throw new Error('Enter a valid contact email.')
 for (const [label, candidate] of [['logo', output.logo_url], ['platform', output.platform_url]] as const) {
  if (candidate) {
   let url: URL
   try { url = new URL(candidate) } catch { throw new Error(`Enter a valid HTTPS ${label} URL.`) }
   if (url.protocol !== 'https:' || url.username || url.password) throw new Error(`Use an HTTPS ${label} URL without credentials.`)
  }
 }
 return output
}
