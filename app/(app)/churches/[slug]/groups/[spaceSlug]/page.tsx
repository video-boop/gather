import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireOrganizationAccess } from '@/lib/auth/organizations'
import { createClient } from '@/lib/supabase/server'
import { loadPosts } from '@/lib/feed'
import PostComposer from '@/components/feed/PostComposer'
import PostFeed from '@/components/feed/PostFeed'
import { getCommunitySettings } from '@/lib/community-settings-server'

export const dynamic = 'force-dynamic'

export default async function OrganizationGroupFeed({ params }: { params: Promise<{ slug: string; spaceSlug: string }> }) {
  const { slug, spaceSlug } = await params
  const access = await requireOrganizationAccess(slug)
  const db = await createClient()
  const settings = await getCommunitySettings()
  const { data: space } = await db.from('spaces').select('id,name,description').eq('organization_id', access.organization.id).eq('slug', spaceSlug).eq('is_active', true).maybeSingle()
  if (!space) notFound()
  const posts = await loadPosts(db, { spaceId: space.id })
  return <><nav className="space-breadcrumb" aria-label="Breadcrumb"><Link href={`/churches/${slug}`}>{access.organization.name}</Link><span>/</span><Link href={`/churches/${slug}/groups`}>Rooms</Link></nav><div className="feed-header"><div><h1 className="feed-title">{space.name}</h1><p style={{ fontSize: 12, color: 'var(--grey)', marginTop: 2 }}>{space.description}</p></div><div className="online-count"><div className="dot-live" /><span>Gathering Place only</span></div></div><PostComposer userId={access.user.id} spaceId={space.id} schedulingEnabled={settings.feature_flags.scheduled_posts} /><PostFeed initialPosts={posts} currentUserId={access.user.id} spaceId={space.id} /></>
}
