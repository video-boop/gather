import { isRecord, isTier, isHttpUrl } from './validation'
export function parseSpace(value: unknown, creating = false) {
  if (!isRecord(value)) throw new Error('Invalid group details.')
  const out: Record<string, unknown> = {}
  for (const [field, limit] of [['name', 200], ['category', 80], ['description', 10000]] as const) {
    if (field in value || creating) {
      const text = value[field]
      if (typeof text !== 'string' || text.length > limit || (field !== 'description' && !text.trim())) throw new Error(`Enter a valid ${field}.`)
      out[field] = text.trim()
    }
  }
  if ('min_tier' in value || creating) {
    if (!isTier(value.min_tier)) throw new Error('Choose a membership tier.')
    out.min_tier = value.min_tier
  }
  if ('sort_order' in value || creating) {
    if (typeof value.sort_order !== 'number' || !Number.isInteger(value.sort_order) || value.sort_order < 0 || value.sort_order > 100000) throw new Error('Order must be a whole number from 0 to 100000.')
    out.sort_order = value.sort_order
  }
  if ('is_active' in value || creating) {
    if (typeof value.is_active !== 'boolean') throw new Error('Choose active or inactive.')
    out.is_active = value.is_active
  }
  if ('banner_url' in value) {
    if (value.banner_url !== null && !isHttpUrl(value.banner_url)) throw new Error('Invalid banner URL.')
    out.banner_url = value.banner_url
  }
  if (creating) {
    if (typeof value.slug !== 'string' || value.slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.slug)) throw new Error('Use lowercase letters, numbers, and single hyphens for the URL.')
    out.slug = value.slug
  } else if ('slug' in value) throw new Error('Group URLs cannot be changed after creation.')
  if (!Object.keys(out).length) throw new Error('No changes provided.')
  return out
}
