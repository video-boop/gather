export const TIERS = ['free', 'community', 'training', 'mentorship'] as const
export type Tier = typeof TIERS[number]
export function isTier(value: unknown): value is Tier {
  return typeof value === 'string' && TIERS.includes(value as Tier)
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export function isHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048) return false
  try { return ['https:', 'http:'].includes(new URL(value).protocol) } catch { return false }
}

export function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch { return false }
}

export const EVENT_CATEGORIES = ['conference', 'workshop', 'meetup', 'training', 'festival', 'worship', 'film', 'music', 'technology', 'media', 'arts', 'other'] as const
export const EVENT_FORMATS = ['in_person', 'online', 'hybrid'] as const
export type EventCategory = typeof EVENT_CATEGORIES[number]
export type EventFormat = typeof EVENT_FORMATS[number]

function optionalText(value: unknown, label: string, max: number) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || value.length > max) throw new Error(`${label} must be at most ${max} characters.`)
  return value.trim() || null
}

function optionalCoordinate(value: unknown, label: string, min: number, max: number) {
  if (value === undefined || value === null || value === '') return null
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number) || number < min || number > max) throw new Error(`Enter a valid ${label}.`)
  return number
}

export function parseEventDirectoryDetails(value: unknown) {
  if (!isRecord(value)) throw new Error('Invalid scheduling details.')
  const category = value.category ?? 'technology'
  const eventFormat = value.event_format ?? 'online'
  if (typeof category !== 'string' || !EVENT_CATEGORIES.includes(category as EventCategory)) throw new Error('Choose a valid category.')
  if (typeof eventFormat !== 'string' || !EVENT_FORMATS.includes(eventFormat as EventFormat)) throw new Error('Choose a valid format.')
  const latitude = optionalCoordinate(value.latitude, 'latitude', -90, 90)
  const longitude = optionalCoordinate(value.longitude, 'longitude', -180, 180)
  if ((latitude === null) !== (longitude === null)) throw new Error('Provide both latitude and longitude, or leave both blank.')
  const registrationUrl = optionalText(value.registration_url, 'Registration URL', 2048)
  const imageUrl = optionalText(value.image_url, 'Image URL', 2048)
  if (registrationUrl && !isHttpsUrl(registrationUrl)) throw new Error('Enter a secure HTTPS registration URL.')
  if (imageUrl && !isHttpsUrl(imageUrl)) throw new Error('Enter a secure HTTPS image URL.')
  return {
    category: category as EventCategory,
    event_format: eventFormat as EventFormat,
    organizer_name: optionalText(value.organizer_name, 'Organizer name', 160) ?? '',
    venue_name: optionalText(value.venue_name, 'Venue name', 200),
    city: optionalText(value.city, 'City', 120),
    region: optionalText(value.region, 'State or region', 120),
    country: optionalText(value.country, 'Country', 120),
    latitude,
    longitude,
    registration_url: registrationUrl,
    image_url: imageUrl,
  }
}

export function parseEventSubmission(value: unknown) {
  if (!isRecord(value)) throw new Error('Invalid Gathering details.')
  const { title, description, scheduled_at, duration_minutes } = value
  if (typeof title !== 'string' || !title.trim() || title.length > 200) throw new Error('Enter a Gathering title (up to 200 characters).')
  if (typeof description !== 'string' || description.length > 10000) throw new Error('Description must be at most 10,000 characters.')
  if (typeof scheduled_at !== 'string' || !Number.isFinite(Date.parse(scheduled_at))) throw new Error('Choose a valid date.')
  const duration = typeof duration_minutes === 'number' ? duration_minutes : Number(duration_minutes)
  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) throw new Error('Duration must be between 1 and 1,440 minutes.')
  return {
    title: title.trim(),
    description: description.trim(),
    scheduled_at: new Date(scheduled_at).toISOString(),
    duration_minutes: duration,
    ...parseEventDirectoryDetails(value),
  }
}

export function safeNextPath(value: string | null, fallback = '/dashboard') {
  if (!value?.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u0020]/.test(value)) return fallback
  return value
}

export function parseEvent(value: unknown) {
  if (!isRecord(value)) throw new Error('Invalid scheduling details.')
  const { title, description, scheduled_at, duration_minutes, min_tier, status, host_id, join_url, replay_url, replay_expires_at } = value
  if (typeof title !== 'string' || !title.trim() || title.length > 200) throw new Error('Enter a title (up to 200 characters).')
  if (typeof description !== 'string' || description.length > 10000) throw new Error('Description must be at most 10,000 characters.')
  if (typeof scheduled_at !== 'string' || !Number.isFinite(Date.parse(scheduled_at))) throw new Error('Choose a valid date.')
  if (typeof duration_minutes !== 'number' || !Number.isInteger(duration_minutes) || duration_minutes < 1 || duration_minutes > 1440) throw new Error('Duration must be between 1 and 1,440 minutes.')
  if (!isTier(min_tier)) throw new Error('Choose a valid membership tier.')
  if (typeof status !== 'string' || !['upcoming', 'live', 'ended'].includes(status)) throw new Error('Choose a valid status.')
  if (!isUuid(host_id)) throw new Error('Choose a host.')
  if (join_url && !isHttpUrl(join_url)) throw new Error('Enter an HTTP or HTTPS meeting URL.')
  if (replay_url && !isHttpUrl(replay_url)) throw new Error('Enter an HTTP or HTTPS replay URL.')
  if (replay_expires_at && (typeof replay_expires_at !== 'string' || !Number.isFinite(Date.parse(replay_expires_at)))) throw new Error('Choose a valid replay expiration date.')
  return {
    title: title.trim(), description: description.trim(), scheduled_at: new Date(scheduled_at).toISOString(),
    duration_minutes, min_tier, is_free: min_tier === 'free', status: String(status), host_id,
    join_url: join_url || null, replay_url: replay_url || null, replay_expires_at: replay_expires_at || null,
    ...parseEventDirectoryDetails(value),
  }
}
