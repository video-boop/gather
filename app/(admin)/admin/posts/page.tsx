import { requireAdmin } from '@/lib/auth/admin'
import PostsModerationTable from './PostsModerationTable'

export default async function AdminPostsPage({
  searchParams,
}: {
  searchParams: Promise<{ space?: string }>
}) {
  const { space } = await searchParams
  const { service: supabase } = await requireAdmin('moderation')

  const [{ data: posts }, { data: spaces }, { data: profiles }] = await Promise.all([
    supabase.from('posts').select('id, body, created_at, author_id, space_id, spaces!inner(organization_id)').is('deleted_at', null).is('spaces.organization_id', null).order('created_at', { ascending: false }).limit(200),
    supabase.from('spaces').select('id, name').is('organization_id', null).order('name'),
    supabase.from('profiles').select('id, first_name, last_name'),
  ])

  const profileMap = Object.fromEntries((profiles ?? []).map(p => [p.id, p]))
  const spaceMap = Object.fromEntries((spaces ?? []).map(s => [s.id, s]))

  const enriched = (posts ?? []).map(p => ({
    ...p,
    profiles: profileMap[p.author_id] ?? null,
    spaces: spaceMap[p.space_id] ?? null,
  }))

  const filtered = space && space !== 'all'
    ? enriched.filter(p => p.space_id === space)
    : enriched

  return (
    <div style={{ padding: '32px 28px 60px' }}>
      <div className="feed-header">
        <h1 className="feed-title">Post <span>Moderation</span></h1>
      </div>
      <PostsModerationTable posts={filtered} spaces={spaces ?? []} activeSpace={space ?? 'all'} />
    </div>
  )
}
