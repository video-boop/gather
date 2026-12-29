import { loadPosts } from '@/lib/feed'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PostFeed from '@/components/feed/PostFeed'
import PostComposer from '@/components/feed/PostComposer'
import FollowSpaceButton from '@/components/spaces/FollowSpaceButton'
import { getCommunitySettings } from '@/lib/community-settings-server'

export const dynamic = 'force-dynamic'

export default async function SpacePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const settings = await getCommunitySettings()

  const { data: space } = await supabase
    .from('spaces')
    .select('id, name, slug, description, banner_url')
    .eq('slug', slug)
    .eq('is_active', true)
    .single()

  if (!space) notFound()

  const { data: follow } = await supabase.from('space_follows')
    .select('space_id, notification_level').eq('user_id', user!.id).eq('space_id', space.id).maybeSingle()

  const posts = await loadPosts(supabase, { spaceId: space.id })

  return (
    <>
      <nav className="space-breadcrumb" aria-label="Breadcrumb"><Link href="/dashboard">Home feed</Link><span>/</span><Link href="/spaces">Explore groups</Link></nav>
      {/* Space banner */}
      {space.banner_url && (
        <div style={{
          height: 160,
          background: `url(${space.banner_url}) center/cover no-repeat`,
          borderBottom: '0.5px solid var(--border)',
        }} />
      )}

      <div className="feed-header" style={space.banner_url ? { paddingTop: 20 } : {}}>
        <div><h1 className="feed-title">{space.name}</h1>
          {space.description && <p style={{ fontSize: 12, color: 'var(--grey)', marginTop: 2 }}>{space.description}</p>}
        </div>
        <FollowSpaceButton userId={user!.id} spaceId={space.id} initialFollowing={Boolean(follow)} initialNotificationLevel={follow?.notification_level ?? 'highlights'} />
      </div>

      <PostComposer userId={user!.id} spaceId={space.id} schedulingEnabled={settings.feature_flags.scheduled_posts} />

      <PostFeed initialPosts={posts} currentUserId={user!.id} spaceId={space.id} />
    </>
  )
}
