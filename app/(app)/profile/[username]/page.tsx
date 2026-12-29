import './profile.css'
import { getCommunitySettings } from '@/lib/community-settings-server'
import { loadPosts } from '@/lib/feed'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import PostFeed from '@/components/feed/PostFeed'
import PostComposer from '@/components/feed/PostComposer'
import Link from 'next/link'
import FollowMemberButton from '@/components/members/FollowMemberButton'
import PlatformLogo from '@/components/profile/PlatformLogo'
import { readCustomLinks } from '@/lib/profile-settings'

export const dynamic = 'force-dynamic'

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

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  const settings = await getCommunitySettings()
  const supabase = await createClient()
  const { data: { user: currentUser } } = await supabase.auth.getUser()

  // username param is either a UUID (id) or username slug
  const isUuid = /^[0-9a-f-]{36}$/.test(username)
  const query = supabase
    .from('profiles')
    .select('id, first_name, last_name, username, bio, role, church_name, location, avatar_url, banner_url, created_at, twitter_url, instagram_url, youtube_url, linkedin_url, website_url, church_website_url, custom_links')

  const { data: profile } = isUuid
    ? await query.eq('id', username).single()
    : await query.eq('username', username).single()

  if (!profile) notFound()

  const posts = await loadPosts(supabase, { authorId: profile.id, profileOnly: true })

  const { count: postCount } = await supabase
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('author_id', profile.id)
    .is('space_id', null)
    .is('deleted_at', null)

  const initials = `${profile.first_name?.[0] ?? ''}${profile.last_name?.[0] ?? ''}`.toUpperCase()
  const isOwnProfile = currentUser?.id === profile.id
  const { data: follow } = !isOwnProfile && currentUser
    ? await supabase.from('member_follows').select('notify_posts').eq('follower_id', currentUser.id).eq('followed_id', profile.id).maybeSingle()
    : { data: null }
  const joinedDate = new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const seenUrls = new Set<string>()
  const socialLinks = [
    { url: profile.twitter_url, label: 'X / Twitter' },
    { url: profile.instagram_url, label: 'Instagram' },
    { url: profile.youtube_url, label: 'YouTube' },
    { url: profile.linkedin_url, label: 'LinkedIn' },
    { url: profile.website_url, label: 'Website' },
    { url: profile.church_website_url, label: 'Church' },
    ...readCustomLinks(profile.custom_links),
  ].filter((link): link is { url: string; label: string } => {
    if (!link.url || seenUrls.has(link.url)) return false
    try {
      const parsed = new URL(link.url)
      if (!['http:', 'https:'].includes(parsed.protocol)) return false
    } catch { return false }
    seenUrls.add(link.url)
    return true
  })

  return (
    <div className="member-profile">
      {/* Profile hero */}
      <div style={{ borderBottom: '0.5px solid var(--border)' }}>

        {/* Banner */}
        <div style={{
          height: 200,
          background: profile.banner_url
            ? `url(${profile.banner_url}) center/cover no-repeat`
            : 'linear-gradient(135deg, rgba(99,68,232,0.3) 0%, rgba(10,5,30,0.8) 100%)',
          position: 'relative',
        }}>
          {/* Avatar overlapping banner */}
          <div style={{ position: 'absolute', bottom: -44, left: 28, zIndex: 2 }}>
            <div className="avatar" style={{
              width: 88, height: 88, fontSize: 30, flexShrink: 0,
              border: '4px solid var(--dark)', borderRadius: '50%',
              background: 'var(--surface)',
            }}>
              {profile.avatar_url
                ? <img src={profile.avatar_url} alt={initials} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
                : initials}
            </div>
          </div>
        </div>

        {/* Content area */}
        <div className="profile-header-content">
          <div className="profile-main-row">

            {/* Info */}
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: 20, fontWeight: 500 }}>
                  {profile.first_name} {profile.last_name}
                </h1>
                {isOwnProfile && (
                  <Link href="/settings">
                    <span style={{
                      fontSize: 11, color: 'var(--grey)', border: '0.5px solid var(--border)',
                      padding: '3px 10px', borderRadius: 4, cursor: 'pointer',
                    }}>
                      Edit Profile
                    </span>
                  </Link>
                )}
              </div>

              <p style={{ fontSize: 13, color: 'var(--grey)', marginTop: 3 }}>
                {roleLabel[profile.role] ?? 'Member'}
                {profile.church_name && ` · ${profile.church_name}`}
                {profile.location && ` · ${profile.location}`}
              </p>

              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', marginTop: 8 }}>
                Member since {joinedDate}
              </p>
              {!isOwnProfile && currentUser && <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginTop: 14 }}>
                <FollowMemberButton userId={currentUser.id} memberId={profile.id} initialFollowing={Boolean(follow)} initialNotify={follow?.notify_posts ?? true} />
                <Link className="btn btn-outline" href={`/messages/${profile.id}`}>Message</Link>
              </div>}

            </div>

            {/* Stats */}
            <div className="profile-stats">
              {[
                { num: postCount ?? 0, label: 'Posts' },
                { num: 0, label: 'Replies' },
                { num: 0, label: 'Likes' },
              ].map(s => (
                <div key={s.label} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 20, fontWeight: 500 }}>{s.num}</div>
                  <div style={{ fontSize: 10, color: 'var(--grey)', marginTop: 2 }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
          {socialLinks.length > 0 && <div className="profile-social-links" aria-label="Profile links">
            {socialLinks.map(link => <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer"><PlatformLogo url={link.url} /><span>{link.label}</span><span aria-hidden="true">↗</span></a>)}
          </div>}
        </div>
      </div>

      {/* Posts */}
      <div className="profile-timeline">
        <div style={{ padding: '14px 24px 8px' }}>
          <span style={{ fontSize: 10, fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.25)' }}>
            Profile posts · Community members
          </span>
        </div>

        {isOwnProfile && <PostComposer userId={currentUser!.id} schedulingEnabled={settings.feature_flags.scheduled_posts} />}
        <PostFeed key={posts.map(p => `${p.id}:${p.updated_at}`).join(',')} initialPosts={posts} currentUserId={currentUser!.id} authorId={profile.id} profileOnly />
      </div>
    </div>
  )
}
