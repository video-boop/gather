import type { EventCategory, EventFormat } from './validation'

export type DirectoryEvent = {
  id: string
  title: string
  description: string | null
  starts_on: string | null
  ends_on: string | null
  event_timezone: string | null
  scheduled_at: string
  duration_minutes: number | null
  is_free: boolean | null
  category: EventCategory
  event_format: EventFormat
  organizer_name: string
  venue_name: string | null
  city: string | null
  region: string | null
  country: string | null
  latitude: number | null
  longitude: number | null
  registration_url: string | null
  image_url: string | null
}

export function categoryLabel(category: string) {
  return category.charAt(0).toUpperCase() + category.slice(1).replaceAll('_', ' ')
}

export function formatLabel(format: string) {
  return format === 'in_person' ? 'In person' : categoryLabel(format)
}

export function eventLocation(event: Pick<DirectoryEvent, 'event_format' | 'venue_name' | 'city' | 'region' | 'country'>) {
  if (event.event_format === 'online') return 'Online'
  const place = [event.venue_name, event.city, event.region, event.country].filter(Boolean).join(', ')
  if (event.event_format === 'hybrid') return place ? `Hybrid · ${place}` : 'Hybrid'
  return place || 'Location to be announced'
}

export function distanceMiles(origin: { latitude: number; longitude: number }, destination: { latitude: number | null; longitude: number | null }) {
  if (destination.latitude === null || destination.longitude === null) return null
  const radians = (degrees: number) => degrees * Math.PI / 180
  const earthRadiusMiles = 3958.8
  const lat = radians(destination.latitude - origin.latitude)
  const lon = radians(destination.longitude - origin.longitude)
  const a = Math.sin(lat / 2) ** 2 + Math.cos(radians(origin.latitude)) * Math.cos(radians(destination.latitude)) * Math.sin(lon / 2) ** 2
  return earthRadiusMiles * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Date-only conference schedules stay in the organizer's calendar, not the viewer's timezone.
export function eventDateRange(start: string, end: string) {
  const format = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
  return format.formatRange(new Date(`${start}T12:00:00Z`), new Date(`${end}T12:00:00Z`))
}

export function eventIsCurrent(event: Pick<DirectoryEvent, 'ends_on' | 'event_timezone' | 'scheduled_at'>, now = new Date()) {
  if (!event.ends_on) return new Date(event.scheduled_at) >= now
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: event.event_timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  return event.ends_on >= today
}
