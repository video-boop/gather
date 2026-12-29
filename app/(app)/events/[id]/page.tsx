'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { categoryLabel, eventDateRange, eventLocation, formatLabel } from '@/lib/events'

interface Event {
  id: string
  title: string
  description: string | null
  starts_on: string | null
  ends_on: string | null
  scheduled_at: string
  duration_minutes: number
  is_free: boolean
  min_tier: string
  replay_url: string | null
  replay_expires_at: string | null
  registration_count: number
  status: string
  host_id: string | null
  organization_id: string | null
  organizations: { slug: string; name: string } | null
  category: string
  event_format: 'in_person' | 'online' | 'hybrid'
  organizer_name: string
  venue_name: string | null
  city: string | null
  region: string | null
  country: string | null
  registration_url: string | null
  image_url: string | null
  host: { first_name: string; last_name: string; avatar_url: string | null } | null
}

function calculateCountdown(targetTime: number, now: number) {
  const diff = targetTime - now
  if (diff <= 0) return { days: 0, hours: 0, mins: 0, secs: 0, done: true }
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    mins: Math.floor((diff % 3600000) / 60000),
    secs: Math.floor((diff % 60000) / 1000),
    done: false,
  }
}

function useCountdown(targetTime: number | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return targetTime === null
    ? { days: 0, hours: 0, mins: 0, secs: 0, done: true }
    : calculateCountdown(targetTime, now)
}

export default function EventPage() {
  const params = useParams()
  const router = useRouter()
  const [supabase] = useState(createClient)

  const [event, setEvent] = useState<Event | null>(null)
  const [registered, setRegistered] = useState(false)
  const [loading, setLoading] = useState(true)
  const [registering, setRegistering] = useState(false)
  const [error, setError] = useState('')
  const [userId, setUserId] = useState<string | null>(null)
  const [joinUrl, setJoinUrl] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/'); return }
      setUserId(user.id)

      const { data } = await supabase
        .from('events')
        .select(`
          id, title, description, starts_on, ends_on, scheduled_at, duration_minutes,
          is_free, min_tier, replay_url, replay_expires_at, registration_count, status, host_id, organization_id, organizations(slug,name),
          category, event_format, organizer_name, venue_name, city, region, country, registration_url, image_url
        `)
        .eq('id', params.id as string)
        .single()

      if (data) {
        const { data: host } = data.host_id
          ? await supabase.from('profiles').select('first_name, last_name, avatar_url').eq('id', data.host_id).maybeSingle()
          : { data: null }
        const organization = Array.isArray(data.organizations) ? data.organizations[0] ?? null : data.organizations
        setEvent({ ...data, organizations: organization, host } as Event)
      }

      const { data: reg } = await supabase
        .from('event_registrations')
        .select('id')
        .eq('event_id', params.id as string)
        .eq('user_id', user.id)
        .maybeSingle()

      setRegistered(!!reg)
      if (reg) {
        const { data: meeting } = await supabase.from('event_meeting_details').select('join_url').eq('event_id', params.id as string).maybeSingle()
        setJoinUrl(meeting?.join_url ?? null)
      }
      setLoading(false)
    }
    load()
  }, [params.id, router, supabase])

  async function handleRegister() {
    if (!userId || !event) return
    setRegistering(true)
    setError('')
    const { error: registrationError } = await supabase.from('event_registrations').insert({ event_id: event.id, user_id: userId })
    if (registrationError && registrationError.code !== '23505') setError('Could not register. Please try again.')
    else {
      setRegistered(true)
      const { data: meeting } = await supabase.from('event_meeting_details').select('join_url').eq('event_id', event.id).maybeSingle()
      setJoinUrl(meeting?.join_url ?? null)
    }
    setRegistering(false)
  }

  const countdown = useCountdown(event ? new Date(event.scheduled_at).getTime() : null)

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
        <span className="spinner" style={{ width: 24, height: 24 }} />
      </div>
    )
  }

  if (!event) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 24px', color: 'var(--grey)' }}>
        <p>Gathering or Session not found.</p>
        <Link href="/events"><button className="btn btn-ghost" style={{ marginTop: 16 }}>Back to Gatherings</button></Link>
      </div>
    )
  }

  const isUpcoming = event.status === 'upcoming'
  const isLive = event.status === 'live'
  const hasEnded = event.status === 'ended'
  const isSession = Boolean(event.organizations)
  const scheduledDate = new Date(event.scheduled_at)
  const hostInitials = event.host
    ? `${event.host.first_name?.[0] ?? ''}${event.host.last_name?.[0] ?? ''}`.toUpperCase()
    : 'JM'

  return (
    <>
      {/* Top nav */}
      <div style={{
        padding: '16px 24px 14px',
        borderBottom: '0.5px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        background: 'rgba(8,8,8,0.92)',
        backdropFilter: 'blur(8px)',
        zIndex: 5,
      }}>
        <Link href={event?.organizations ? `/churches/${event.organizations.slug}/events` : '/events'}>
          <span style={{ fontSize: 13, color: 'var(--grey)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
            ← {event?.organizations ? `${event.organizations.name} Sessions` : 'Community Gatherings'}
          </span>
        </Link>
        {isLive && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: 'rgba(239,68,68,0.12)', border: '0.5px solid rgba(239,68,68,0.3)',
            borderRadius: 20, padding: '5px 12px',
            fontSize: 11, fontWeight: 500, letterSpacing: '0.08em', color: '#ef4444',
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} />
            LIVE NOW
          </span>
        )}
      </div>

      <div style={{ padding: '32px 28px 60px', maxWidth: 680 }}>
        {event.image_url && <div role="img" aria-label={`${event.title} ${isSession ? 'Session' : 'Gathering'} artwork`} style={{ width: '100%', height: 320, backgroundImage: `url(${JSON.stringify(event.image_url)})`, backgroundSize: 'cover', backgroundPosition: 'center', borderRadius: 10, marginBottom: 24, border: '1px solid var(--border)' }} />}
        {/* Status badge */}
        {isUpcoming && (
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: 'var(--purple-mute)', border: '0.5px solid rgba(99,68,232,0.3)',
            borderRadius: 20, padding: '5px 12px', marginBottom: 20,
          }}>
            <span style={{ fontSize: 11, fontWeight: 500, letterSpacing: '0.08em', color: 'var(--purple)' }}>
              UPCOMING {isSession ? 'SESSION' : 'GATHERING'}
            </span>
          </div>
        )}

        {/* Title */}
        <h1 className="font-display" style={{ fontSize: 'clamp(28px, 4vw, 44px)', letterSpacing: '0.04em', lineHeight: 1.05, marginBottom: 12 }}>
          {event.title.toUpperCase()}
        </h1>

        {event.description && (
          <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6, maxWidth: 560, marginBottom: 24 }}>
            {event.description}
          </p>
        )}

        {/* Meta */}
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginBottom: 28 }}>
          {[
            ...(event.starts_on && event.ends_on ? [{ label: eventDateRange(event.starts_on, event.ends_on) }, { label: 'See organizer for daily schedule' }] : [
              { label: scheduledDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) },
              { label: scheduledDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) },
              { label: `${event.duration_minutes} min` },
            ]),
            { label: categoryLabel(event.category) },
            { label: formatLabel(event.event_format) },
            { label: eventLocation(event) },
            { label: event.registration_url ? 'Tickets and pricing through organizer' : event.is_free ? 'Free to attend' : 'Community+' },
          ].map((m, i) => (
            <span key={i} style={{ fontSize: 13, color: 'var(--grey)' }}>{m.label}</span>
          ))}
        </div>

        {/* Countdown */}
        {isUpcoming && !event.starts_on && !countdown.done && (
          <div style={{
            background: 'var(--surface)', border: '0.5px solid var(--border)',
            borderRadius: 10, padding: '20px 24px', marginBottom: 28, display: 'inline-block',
          }}>
            <div style={{ fontSize: 10, fontWeight: 500, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)', marginBottom: 12 }}>
              Starts In
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              {[
                { num: countdown.days, unit: 'Days' },
                { num: countdown.hours, unit: 'Hours' },
                { num: countdown.mins, unit: 'Mins' },
                { num: countdown.secs, unit: 'Secs' },
              ].map((b, i) => (
                <div key={b.unit} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {i > 0 && <span className="font-display" style={{ fontSize: 28, color: 'rgba(255,255,255,0.15)' }}>:</span>}
                  <div style={{ textAlign: 'center', minWidth: 52 }}>
                    <div className="font-display" style={{ fontSize: 32, letterSpacing: '0.04em', lineHeight: 1 }}>
                      {String(b.num).padStart(2, '0')}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--grey)', marginTop: 3, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                      {b.unit}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CTA */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 36 }}>
          {error && <p role="alert" style={{ color: '#f87171', marginBottom: 12 }}>{error}</p>}
          {isUpcoming && event.registration_url && <a className="btn btn-primary" href={event.registration_url} target="_blank" rel="noopener noreferrer">Register on organizer site ↗</a>}
          {isUpcoming && !registered && (
            <button className="btn btn-primary" onClick={handleRegister} disabled={registering}>
              {registering ? <span className="spinner" /> : event.registration_url ? 'Save RSVP' : event.is_free ? 'Register for Free →' : 'Register →'}
            </button>
          )}
          {isLive && !registered && <span style={{ fontSize: 12, color: 'var(--grey)' }}>Registration has closed.</span>}
          {(isUpcoming || isLive) && registered && (
            <button className="btn btn-ghost" disabled>
              ✓ Registered
            </button>
          )}
          {(isUpcoming || isLive) && registered && joinUrl && <a className="btn btn-primary" href={joinUrl} target="_blank" rel="noopener noreferrer">{isLive ? 'Join Live Now →' : 'Open Meeting Link →'}</a>}
          {(isUpcoming || isLive) && registered && !joinUrl && !event.registration_url && <span style={{ fontSize: 12, color: 'var(--grey)' }}>Meeting link coming soon.</span>}
          {hasEnded && event.replay_url && (
            <a className="btn btn-primary" href={event.replay_url} target="_blank" rel="noopener noreferrer">Watch Replay →</a>
          )}
          {event.is_free && !event.registration_url && (
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>
              Free for members · <strong style={{ color: 'rgba(255,255,255,0.55)' }}>Register to receive the meeting link</strong>
            </p>
          )}
        </div>

        {/* Host */}
        <div style={{
          background: 'var(--surface)', border: '0.5px solid var(--border)',
          borderRadius: 8, padding: 16, display: 'flex', alignItems: 'center',
          gap: 14, maxWidth: 420,
        }}>
          <div className="avatar" style={{ width: 48, height: 48, fontSize: 16, flexShrink: 0 }}>
            {event.host?.avatar_url
              ? <img src={event.host.avatar_url} alt={hostInitials} />
              : hostInitials}
          </div>
          <div>
            <div style={{ fontSize: 10, fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)', marginBottom: 4 }}>
              Hosted By
            </div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>
              {event.organizer_name || (event.host ? `${event.host.first_name} ${event.host.last_name}` : 'Community')}
            </div>
            <div style={{ fontSize: 12, color: 'var(--grey)' }}>Community</div>
          </div>
        </div>
      </div>
    </>
  )
}
