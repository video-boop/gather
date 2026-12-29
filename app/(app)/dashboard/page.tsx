import './home-feed.css'
import LocalEventTime from '@/components/LocalEventTime'
import WelcomeChecklist from '@/components/onboarding/WelcomeChecklist'
import { getCommunitySettings } from '@/lib/community-settings-server'
import { loadPosts } from '@/lib/feed'
import { createClient } from '@/lib/supabase/server'
import PostComposer from '@/components/feed/PostComposer'
import PostFeed from '@/components/feed/PostFeed'
import Link from 'next/link'
import { staffRole } from '@/lib/auth/permissions'

export const dynamic = 'force-dynamic'

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ feature?: string }> }) {
  const settings = await getCommunitySettings()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const query = await searchParams

  const [{ data: postingGroups }, { data: follows }, { data: memberFollows }, { data: upcomingEvent }, { data: profile }] = await Promise.all([
    supabase.from('spaces').select('id, name').eq('is_active', true).is('organization_id', null).order('sort_order').order('name'),
    supabase.from('space_follows').select('space_id').eq('user_id', user!.id),
    supabase.from('member_follows').select('followed_id').eq('follower_id', user!.id),
    supabase.from('events').select('id, title, scheduled_at, is_free').is('organization_id', null).gte('scheduled_at', new Date().toISOString()).eq('status', 'upcoming').order('scheduled_at', { ascending: true }).limit(1).single(),
    supabase.from('profiles').select('is_admin,staff_role').eq('id', user!.id).single(),
  ])
  const staff = staffRole(profile) !== 'member'
  const visible = (key: keyof typeof settings.feature_flags) => settings.feature_flags[key] || staff
  const followedSpaceIds = (follows ?? []).map(follow => follow.space_id)
  const posts = visible('groups') ? await loadPosts(supabase) : []

  return (
    <div className="home-feed">
      <div className="feed-header">
        <h1 className="feed-title">Community <span>Feed</span></h1>
        <div className="online-count">
          <div className="dot-live" />
          <span>Community</span>
        </div>
      </div>

      {query.feature === 'unavailable' && <p className="feature-unavailable" role="status">That feature has not been released to members yet.</p>}
      {user && <WelcomeChecklist db={supabase} userId={user.id} />}
      {settings.welcome_text && <section className="course-admin-section" style={{ margin: '0 24px 20px' }}><h2>Welcome to {settings.community_name}</h2><p style={{ whiteSpace: 'pre-wrap' }}>{settings.welcome_text}</p><Link href="/community-info">Community guidelines & contact →</Link></section>}
      <nav className="feed-discover" aria-label="Explore the community">
        {visible('groups') && <Link href="/spaces"><strong>Find your groups ↗</strong><span>Discussions, learning & regional chapters</span></Link>}
        {visible('courses') && <Link href="/courses"><strong>Video courses ↗</strong><span>Explore the lesson library</span></Link>}
        {visible('directory') && <Link href="/directory"><strong>Meet the members ↗</strong><span>Connect with your community</span></Link>}
      </nav>

      {visible('groups') ? <PostComposer userId={user!.id} groups={postingGroups ?? []} schedulingEnabled={visible('scheduled_posts')} /> : <section className="course-admin-section feature-off-card"><h2>Community discussions are paused</h2><p>Groups and posting will appear here when they are released.</p></section>}

      {visible('events') && upcomingEvent && (
        <div className="event-banner">
          <div>
            <div className="event-label">Upcoming Gathering</div>
            <div className="event-title-sm">{upcomingEvent.title}</div>
            <div className="event-meta">
              <LocalEventTime value={upcomingEvent.scheduled_at} />
              {upcomingEvent.is_free && ' · Free to attend'}
            </div>
          </div>
          <Link className="event-cta" href={`/events/${upcomingEvent.id}`}>View gathering</Link>
        </div>
      )}

      {visible('groups') && <PostFeed key={posts.map(p => `${p.id}:${p.updated_at}`).join(',')} initialPosts={posts} currentUserId={user!.id} followedSpaceIds={followedSpaceIds} followedMemberIds={(memberFollows ?? []).map(follow => follow.followed_id)} />}
    </div>
  )
}
