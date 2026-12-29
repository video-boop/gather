import LocalEventTime from '@/components/LocalEventTime'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { EVENT_CATEGORIES, EVENT_FORMATS } from '@/lib/validation'
import { categoryLabel, eventDateRange, eventIsCurrent, distanceMiles, eventLocation, formatLabel, type DirectoryEvent } from '@/lib/events'
import GeolocationButton from './GeolocationButton'
import EventSubmissionForm from './EventSubmissionForm'

type Search = { q?: string; category?: string; format?: string; location?: string; date?: string; sort?: string; year?: string; lat?: string; lng?: string; submitted?: string }

function coordinate(value: string | undefined, min: number, max: number) {
  const number = Number(value)
  return value && Number.isFinite(number) && number >= min && number <= max ? number : null
}

export default async function EventsDirectory({ searchParams }: { searchParams: Promise<Search> }) {
  const filters = await searchParams
  const now = new Date()
  const yesterday = new Date(now.getTime() - 86400000).toISOString().slice(0, 10)
  const db = await createClient()
  const { data, error } = await db.from('events').select('id,title,description,starts_on,ends_on,event_timezone,scheduled_at,duration_minutes,is_free,category,event_format,organizer_name,venue_name,city,region,country,latitude,longitude,registration_url,image_url')
    .is('organization_id', null)
    .in('status', ['upcoming', 'live'])
    .or(`scheduled_at.gte.${now.toISOString()},ends_on.gte.${yesterday}`)
    .order('scheduled_at', { ascending: true })
    .limit(250)
  if (error) throw new Error('Could not load the community Gatherings calendar.')

  const q = filters.q?.trim().toLocaleLowerCase() ?? ''
  const locationQuery = filters.location?.trim().toLocaleLowerCase() ?? ''
  const category = EVENT_CATEGORIES.includes(filters.category as typeof EVENT_CATEGORIES[number]) ? filters.category : ''
  const format = EVENT_FORMATS.includes(filters.format as typeof EVENT_FORMATS[number]) ? filters.format : ''
  const latitude = coordinate(filters.lat, -90, 90)
  const longitude = coordinate(filters.lng, -180, 180)
  const origin = latitude !== null && longitude !== null ? { latitude, longitude } : null
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1)

  const currentEvents = ((data ?? []) as DirectoryEvent[]).filter(event => eventIsCurrent(event, now))
  const years = [...new Set(currentEvents.map(event => (event.starts_on || event.scheduled_at).slice(0, 4)))].sort()
  let events = currentEvents
  events = events.filter(event => {
    const searchText = [event.title, event.description, event.organizer_name, event.venue_name, event.city, event.region, event.country].filter(Boolean).join(' ').toLocaleLowerCase()
    const locationText = [event.venue_name, event.city, event.region, event.country].filter(Boolean).join(' ').toLocaleLowerCase()
    return (!filters.year || (event.starts_on || event.scheduled_at).startsWith(filters.year))
      && (!q || searchText.includes(q))
      && (!locationQuery || locationText.includes(locationQuery))
      && (!category || event.category === category)
      && (!format || event.event_format === format)
      && (filters.date !== 'month' || new Date(event.scheduled_at) < monthEnd)
  })
  if (filters.sort === 'nearby' && origin) {
    events.sort((a, b) => (distanceMiles(origin, a) ?? Number.POSITIVE_INFINITY) - (distanceMiles(origin, b) ?? Number.POSITIVE_INFINITY))
  }

  return <main className="events-directory">
    <section className="events-hero">
      <div>
        <p className="events-eyebrow">PUBLIC GATHERINGS</p>
        <h1>Christian tech, media <span>&amp; arts Gatherings</span></h1>
        <p>Find gatherings for church production, worship technology, and creative ministry, alongside industry shows like NAB, LDI, InfoComm, and Cine Gear where church production teams connect. Compare confirmed dates and visit each organizer for details.</p>
      </div>
      <EventSubmissionForm />
    </section>

    {filters.submitted === '1' && <p className="events-success" role="status">Thanks — your Gathering is in the review queue. Staff will check it before it appears here.</p>}

    <form className="events-filters" method="get">
      <label>Search<input name="q" defaultValue={filters.q} placeholder="Gathering, organizer, or topic" /></label>
      <label>Category<select name="category" defaultValue={category}><option value="">All categories</option>{EVENT_CATEGORIES.map(item => <option key={item} value={item}>{categoryLabel(item)}</option>)}</select></label>
      <label>Format<select name="format" defaultValue={format}><option value="">Any format</option>{EVENT_FORMATS.map(item => <option key={item} value={item}>{formatLabel(item)}</option>)}</select></label>
      <label>Location<input name="location" defaultValue={filters.location} placeholder="City, state, or country" /></label>
      <label>Date<select name="date" defaultValue={filters.date ?? ''}><option value="">All upcoming</option><option value="month">This month</option></select></label>
      <label>Year<select name="year" defaultValue={filters.year ?? ''}><option value="">All years</option>{years.map(year => <option key={year} value={year}>{year}</option>)}</select></label>
      <label>Sort<select name="sort" defaultValue={filters.sort ?? 'soonest'}><option value="soonest">Soonest</option><option value="nearby" disabled={!origin}>Nearest to me</option></select></label>
      {origin && <><input type="hidden" name="lat" value={origin.latitude} /><input type="hidden" name="lng" value={origin.longitude} /></>}
      <div className="events-filter-actions"><button className="btn btn-primary btn-sm" type="submit">Apply filters</button><Link className="btn btn-ghost btn-sm" href="/events">Reset</Link><GeolocationButton active={Boolean(origin)} /></div>
    </form>

    <div className="events-results-heading"><div><strong>{events.length}</strong> Gathering{events.length === 1 ? '' : 's'} found</div>{origin && <span>Nearby sorting is available for Gatherings with map coordinates.</span>}</div>

    <section className="events-grid" aria-label="Community Gatherings">
      {events.map(event => {
        const distance = origin ? distanceMiles(origin, event) : null
        return <article className="event-directory-card" key={event.id}>
          {event.image_url && <div className="event-card-image" role="img" aria-label={`${event.title} Gathering artwork`} style={{ backgroundImage: `linear-gradient(180deg, transparent, rgba(8,8,8,.72)), url(${JSON.stringify(event.image_url)})` }} />}
          <div className="event-card-body">
            <div className="event-card-badges"><span className="badge badge-purple">{categoryLabel(event.category)}</span><span className="badge badge-grey">{formatLabel(event.event_format)}</span>{distance !== null && <span className="badge badge-grey">{Math.round(distance)} mi</span>}</div>
            <div>{event.starts_on && event.ends_on ? <time dateTime={event.starts_on}>{eventDateRange(event.starts_on, event.ends_on)}</time> : <LocalEventTime value={event.scheduled_at} />}</div>
            <h2><Link href={`/events/${event.id}`}>{event.title}</Link></h2>
            <p className="event-location">⌖ {eventLocation(event)}</p>
            {event.organizer_name && <p className="event-organizer">Hosted by {event.organizer_name}</p>}
            <p className="event-description">{event.description || 'More details coming soon.'}</p>
            <div className="event-card-actions"><Link className="btn btn-ghost btn-sm" href={`/events/${event.id}`}>View details</Link>{event.registration_url && <a className="btn btn-primary btn-sm" href={event.registration_url} target="_blank" rel="noopener noreferrer">Official details & tickets ↗</a>}</div>
          </div>
        </article>
      })}
      {!events.length && <div className="events-empty"><h2>No Gatherings match these filters.</h2><p>Try a broader search, or submit a Gathering for the community.</p><Link className="btn btn-ghost btn-sm" href="/events">Clear filters</Link></div>}
    </section>

    <section aria-labelledby="church-conference-updates" style={{ marginTop: 32 }}>
      <h2 id="church-conference-updates">More conferences &amp; upcoming announcements</h2>
      <p><a href="https://www.churchfacilitiesexpo.com/" target="_blank" rel="noopener noreferrer">CFX / Church Production Conference ↗</a> · <a href="https://capturesummit.com/" target="_blank" rel="noopener noreferrer">Capture Summit ↗</a></p>
      <p>Visit the organizers for their next announcements. Capture’s latest listed event was September 14–16, 2026. CFX’s next-event page currently shows conflicting years, so neither is included in the confirmed upcoming dates above.</p>
      <p><a href="https://www.cinegearexpo.com/la-expo/registration/" target="_blank" rel="noopener noreferrer">Cine Gear Expo LA 2027 ↗</a> — Film and production technology, camera and lighting demonstrations, seminars, and industry connections. Registration is expected to reopen in early spring 2027; exact event dates and the 2027 venue are not yet confirmed on the official page.</p>
    </section>
  </main>
}
