import Image from 'next/image'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { loadPosts, type FeedPost } from '@/lib/feed'

function PostSummary({ post, photo = false }: { post: FeedPost; photo?: boolean }) {
  const name = post.author ? `${post.author.first_name} ${post.author.last_name}`.trim() : 'Member'
  return <li>
    <Link className="gathering-activity-link" href={`/posts/${post.id}`}>
      {photo && post.image_paths?.[0] && <Image src={`/api/post-images/${post.image_paths[0]}`} alt="Photo shared with the group" width={240} height={160} unoptimized className="gathering-activity-photo" />}
      <strong>{name || 'Member'}</strong>
      <span className="gathering-activity-excerpt">{post.body || 'View the shared update'}</span>
      <small>{post.space?.name} · {new Date(post.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}</small>
    </Link>
  </li>
}

export default async function GatheringPlaceActivity({ organizationId, slug, timezone }: {
  organizationId: string; slug: string; timezone: string
}) {
  // Use the member's client so Room and post visibility still follows RLS.
  const db = await createClient()
  const [rooms, leaders, events] = await Promise.all([
    db.from('spaces').select('id').eq('organization_id', organizationId).eq('is_active', true),
    db.from('organization_members').select('user_id').eq('organization_id', organizationId).in('role', ['owner', 'admin', 'trainer']),
    db.from('events').select('id,title,scheduled_at,status').eq('organization_id', organizationId)
      .or(`status.eq.live,and(status.eq.upcoming,scheduled_at.gte.${new Date().toISOString()})`)
      .order('scheduled_at', { ascending: true }).limit(3),
  ])
  let posts: FeedPost[] = []
  let postsUnavailable = Boolean(rooms.error)
  if (!postsUnavailable) {
    try {
      posts = await loadPosts(db, { spaceIds: (rooms.data ?? []).map(room => room.id) })
    } catch {
      postsUnavailable = true
    }
  }
  const leaderIds = new Set((leaders.data ?? []).map(member => member.user_id))
  const updates = posts.filter(post => post.author?.id && leaderIds.has(post.author.id)).slice(0, 2)
  const media = posts.filter(post => post.image_paths?.length || /https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be|vimeo\.com)\//i.test(post.body)).slice(0, 2)
  const unavailable = 'Updates couldn’t load. Please try again shortly.'
  return <section className="gathering-activity" aria-labelledby="gathering-activity-title">
    <header className="gathering-activity-heading"><h2 id="gathering-activity-title">What’s Happening</h2><p>A little of what’s new with your people.</p></header>
    <div className="explore-grid">
      <article className="explore-card">
        <h3>Recent conversations</h3>
        {postsUnavailable ? <p role="status">{unavailable}</p> : posts.length ? <ul className="gathering-activity-list">{posts.slice(0, 3).map(post => <PostSummary key={post.id} post={post} />)}</ul> : <p>It’s quiet here. Check in with your group and start a conversation.</p>}
        <Link className="explore-text-link" href={`/churches/${slug}/groups`}>Open conversations →</Link>
      </article>
      <article className="explore-card">
        <h3>Upcoming events</h3>
        {events.error ? <p role="status">Events couldn’t load. Please try again shortly.</p> : events.data?.length ? <ul className="gathering-activity-list">{events.data.map(event => <li key={event.id}><Link className="gathering-activity-link" href={`/events/${event.id}`}><strong>{event.title}</strong><small>{event.status === 'live' ? 'Live now · ' : ''}<time dateTime={event.scheduled_at}>{new Date(event.scheduled_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: timezone, timeZoneName: 'short' })}</time></small></Link></li>)}</ul> : <p>No upcoming events yet. Your group’s next gathering will appear here.</p>}
        <Link className="explore-text-link" href={`/churches/${slug}/events`}>View calendar →</Link>
      </article>
      <article className="explore-card">
        <h3>From your leaders</h3>
        {postsUnavailable || leaders.error ? <p role="status">{unavailable}</p> : updates.length ? <ul className="gathering-activity-list">{updates.map(post => <PostSummary key={post.id} post={post} />)}</ul> : <p>No recent leader updates. Check back for notes from your team.</p>}
      </article>
      <article className="explore-card">
        <h3>Photos & videos</h3>
        {postsUnavailable ? <p role="status">{unavailable}</p> : media.length ? <ul className="gathering-activity-list">{media.map(post => <PostSummary key={post.id} post={post} photo />)}</ul> : <p>Photos and video links shared in recent conversations will appear here.</p>}
      </article>
    </div>
    <aside className="gathering-social" aria-label="Connected social content"><strong>Connected social content</strong><p>Social account connections aren’t available yet. For now, share a social post link in a conversation to keep your group in the loop.</p></aside>
  </section>
}
