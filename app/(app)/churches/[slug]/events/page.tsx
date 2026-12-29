import Link from 'next/link'
import OrganizationEventsManager, { type OrganizationEvent } from '@/components/organizations/OrganizationEventsManager'
import { requireOrganizationAccess } from '@/lib/auth/organizations'
import { canManageOrganization } from '@/lib/organizations'

export default async function OrganizationEvents({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const access = await requireOrganizationAccess(slug)
  const [{ data: events, error }, { data: meetingDetails }] = await Promise.all([
    access.service.from('events').select('id,title,description,scheduled_at,duration_minutes,status,replay_url,replay_expires_at,event_registrations(count)').eq('organization_id', access.organization.id).order('scheduled_at', { ascending: false }),
    access.service.from('event_meeting_details').select('event_id,join_url'),
  ])
  if (error) throw new Error('Could not load the Sessions.')
  const enriched = (events ?? []).map(event => ({ ...event, join_url: meetingDetails?.find(item => item.event_id === event.id)?.join_url ?? null })) as OrganizationEvent[]
  return <div className="explore-page"><Link className="explore-text-link" href={`/churches/${slug}`}>← {access.organization.name}</Link><header className="explore-hero"><p className="explore-eyebrow">SESSION CALENDAR</p><h1>Sessions & live calls</h1><p>Schedule services, rehearsals, team training, and protected Zoom or Google Meet calls.</p></header>
    {canManageOrganization(access.role) ? <OrganizationEventsManager slug={slug} events={enriched} /> : <div className="explore-grid">{enriched.map(event => <Link className="explore-card" href={`/events/${event.id}`} key={event.id}><div className="explore-card-top">{event.status.toUpperCase()}</div><h2>{event.title}</h2><p>{new Date(event.scheduled_at).toLocaleString()} · {event.duration_minutes} minutes</p><div className="explore-card-footer"><span>{event.event_registrations?.[0]?.count ?? 0} registered</span><span>View Session →</span></div></Link>)}</div>}
    {!enriched.length && <div className="explore-empty"><h2>No Sessions yet</h2><p>Church administrators can schedule the first service, rehearsal, or training Session.</p></div>}
  </div>
}
