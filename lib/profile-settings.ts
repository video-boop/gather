import type { SupabaseClient } from '@supabase/supabase-js'

export type ProfileSection = 'profile' | 'links'
export type CustomLink = { label: string; url: string }
export type ProfileForm = Record<'firstName' | 'lastName' | 'username' | 'bio' | 'role' | 'churchName' | 'location' | 'twitterUrl' | 'instagramUrl' | 'youtubeUrl' | 'linkedinUrl' | 'websiteUrl' | 'churchWebsiteUrl', string> & { customLinks?: CustomLink[] }

export function normalizeProfileLink(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
  const url = new URL(candidate)
  if (!['https:', 'http:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password || /\s/.test(trimmed)) {
    throw new Error('Enter a complete website address, such as https://example.com.')
  }
  return url.href
}

export function readCustomLinks(value: unknown): CustomLink[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item: unknown) => {
    if (!item || typeof item !== 'object') return []
    const link = item as Record<string, unknown>
    if (typeof link.label !== 'string' || typeof link.url !== 'string') return []
    const label = link.label.trim()
    if (!label || label.length > 80) return []
    try {
      const url = normalizeProfileLink(link.url)
      return url ? [{ label, url }] : []
    } catch { return [] }
  })
}

export function normalizeCustomLinks(links: CustomLink[] = []): CustomLink[] {
  const normalized = links.flatMap((link, index) => {
    const label = link.label.trim()
    const rawUrl = link.url.trim()
    if (!label && !rawUrl) return []
    if (!label || label.length > 80) throw new Error(`Custom link ${index + 1}: enter a title of up to 80 characters.`)
    let url: string | null
    try { url = normalizeProfileLink(rawUrl) } catch { throw new Error(`Custom link ${index + 1}: enter a complete website address.`) }
    if (!url) throw new Error(`Custom link ${index + 1}: enter a website address.`)
    return [{ label, url }]
  })
  if (JSON.stringify(normalized).length > 90000) throw new Error('Your links exceed the available profile space.')
  return normalized
}

export function profileSectionPatch(form: ProfileForm, section: ProfileSection) {
  if (section === 'profile') return {
    first_name: form.firstName.trim(), last_name: form.lastName.trim(),
    username: form.username.trim() || null, bio: form.bio,
    role: form.role, church_name: form.churchName.trim(), location: form.location.trim(),
  }
  const fields = [
    ['twitter_url', 'twitterUrl', 'Twitter / X'], ['instagram_url', 'instagramUrl', 'Instagram'],
    ['youtube_url', 'youtubeUrl', 'YouTube'], ['linkedin_url', 'linkedinUrl', 'LinkedIn'],
    ['website_url', 'websiteUrl', 'Personal Website'], ['church_website_url', 'churchWebsiteUrl', 'Church Website'],
  ] as const
  return { ...Object.fromEntries(fields.map(([column, key, label]) => {
    try { return [column, normalizeProfileLink(form[key])] }
    catch { throw new Error(`${label}: enter a website address such as https://example.com.`) }
  })), custom_links: normalizeCustomLinks(form.customLinks) }
}

export async function saveProfileSection(db: SupabaseClient, userId: string, form: ProfileForm, section: ProfileSection) {
  // Profiles are created at signup. Update only this section; never upsert a stale full form.
  const patch = profileSectionPatch(form, section)
  const { data, error } = await db.from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', userId).select('id').single()
  if (error || !data) {
    if (error?.code === '23505') throw new Error('That username is already taken.')
    throw new Error(`Could not save your ${section === 'links' ? 'links' : 'profile'}. Please try again.`)
  }
}
