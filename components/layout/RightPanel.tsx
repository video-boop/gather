import { eventDateRange } from '@/lib/events'
import LocalEventTime from '@/components/LocalEventTime'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'

export default async function RightPanel({ userId, tier }: { userId: string; tier: string }) {
  const supabase = await createClient()

  const { data: profile } = await supabase
    .from('profiles')
    .select('first_name, last_name, avatar_url')
    .eq('id', userId)
    .single()

  const { count: postCount } = await supabase
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('author_id', userId)
    .is('deleted_at', null)

  const { data: upcomingEvents } = await supabase
    .from('events')
    .select('id, title, starts_on, ends_on, scheduled_at, is_free')
    .is('organization_id', null)
    .gte('scheduled_at', new Date().toISOString())
    .eq('status', 'upcoming')
    .order('scheduled_at', { ascending: true })
    .limit(3)

  const { data: onlineMembers } = await supabase
    .from('profiles')
    .select('id, first_name, last_name, role, avatar_url')
    .neq('id', userId)
    .limit(5)

  const initials = `${profile?.first_name?.[0] ?? ''}${profile?.last_name?.[0] ?? ''}`.toUpperCase()
  const isPaid = tier !== 'free'

  const roleLabel: Record<string, string> = {
    audio_engineer: 'Audio Engineer',
    camera_operator: 'Camera Operator',
    lighting_designer: 'Lighting Designer',
    broadcast_director: 'Broadcast Director',
    technical_director: 'Technical Director',
    worship_director: 'Worship Director',
    avl_volunteer: 'AVL Volunteer',
    production_pastor: 'Production Pastor',
    other: 'Member',
  }

  return (
    <aside className="right-panel">
      {/* Profile card */}
      <div className="right-card">
        <div className="right-card-title">Your Profile</div>
        <div className="profile-card-inner">
          <div className="avatar lg" style={{ margin: '0 auto 10px' }}>
            {profile?.avatar_url
              ? <img src={profile.avatar_url} alt={initials} />
              : initials || '?'}
          </div>
          <h3>{profile?.first_name} {profile?.last_name}</h3>
          <p style={{ textTransform: 'capitalize' }}>{tier} member</p>
          <div className="profile-stats">
            <div className="stat">
              <div className="stat-num">{postCount ?? 0}</div>
              <div className="stat-label">Posts</div>
            </div>
            <div className="stat">
              <div className="stat-num">0</div>
              <div className="stat-label">Replies</div>
            </div>
            <div className="stat">
              <div className="stat-num">0</div>
              <div className="stat-label">Likes</div>
            </div>
          </div>
        </div>
      </div>

      {/* Upgrade CTA for free users */}
      {!isPaid && (
        <div className="upgrade-card">
          <h4>Unlock Full Access</h4>
          <p>Get all spaces, the member directory, and permanent Gathering replays.</p>
          <Link href="/upgrade">
            <button style={{
              width: '100%', background: 'var(--purple)', color: 'var(--white)',
              border: 'none', padding: 9, borderRadius: 4,
              fontFamily: 'var(--font-body)', fontSize: 12, fontWeight: 500,
              cursor: 'pointer', transition: 'background 0.15s',
            }}>
              Upgrade Membership
            </button>
          </Link>
        </div>
      )}

      {/* Upcoming events */}
      {upcomingEvents && upcomingEvents.length > 0 && (
        <div className="right-card">
          <div className="right-card-title">Upcoming Gatherings</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {upcomingEvents.map(event => (
              <Link key={event.id} href={`/events/${event.id}`}>
                <div style={{
                  padding: '10px 12px',
                  background: 'var(--surface2)',
                  borderRadius: 6,
                  border: '0.5px solid var(--border)',
                  cursor: 'pointer',
                  transition: 'border-color 0.15s',
                }}>
                  <p style={{ fontSize: 12, fontWeight: 500, marginBottom: 3 }}>{event.title}</p>
                  <p style={{ fontSize: 11, color: 'var(--grey)' }}>
                    <>{event.starts_on && event.ends_on ? <time dateTime={event.starts_on}>{eventDateRange(event.starts_on, event.ends_on)}</time> : <LocalEventTime value={event.scheduled_at} />}</>
                    {event.is_free && ' · Free'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
          <Link href="/events"><p style={{ fontSize: 11, color: 'var(--purple)', marginTop: 12 }}>Browse Gatherings →</p></Link>
        </div>
      )}

      {/* Members */}
      {onlineMembers && onlineMembers.length > 0 && (
        <div className="right-card">
          <div className="right-card-title">Members</div>
          <div className="members-list">
            {onlineMembers.map(m => {
              const mi = `${m.first_name?.[0] ?? ''}${m.last_name?.[0] ?? ''}`.toUpperCase()
              return (
                <Link key={m.id} href={`/profile/${m.id}`}>
                  <div className="member-row" style={{ cursor: 'pointer' }}>
                    <div className="avatar sm">
                      {m.avatar_url ? <img src={m.avatar_url} alt={mi} /> : mi}
                    </div>
                    <div className="member-row-info">
                      <p>{m.first_name} {m.last_name}</p>
                      <span>{roleLabel[m.role] ?? 'Member'}</span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
          <Link href="/directory">
            <p style={{ fontSize: 11, color: 'var(--purple)', marginTop: 12, cursor: 'pointer' }}>
              View all members →
            </p>
          </Link>
        </div>
      )}
    </aside>
  )
}
