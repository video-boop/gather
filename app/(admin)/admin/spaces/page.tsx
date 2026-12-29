import { requireAdmin } from '@/lib/auth/admin'
import SpacesManager from './SpacesManager'

export default async function AdminSpacesPage() {
  const { service: supabase } = await requireAdmin('moderation')

  const [{ data: spaces }, postCounts] = await Promise.all([
    supabase.from('spaces').select('*').is('organization_id', null).order('sort_order').order('name'),
    supabase.from('posts').select('space_id').is('deleted_at', null),
  ])

  const counts = (postCounts.data ?? []).reduce((acc: Record<string, number>, p) => {
    acc[p.space_id] = (acc[p.space_id] ?? 0) + 1
    return acc
  }, {})

  const spacesWithCounts = (spaces ?? []).map(s => ({ ...s, post_count: counts[s.id] ?? 0 }))

  return (
    <div style={{ padding: '32px 28px 60px' }}>
      <div className="feed-header">
        <h1 className="feed-title">Group <span>Management</span></h1>
      </div>
      <SpacesManager spaces={spacesWithCounts} />
    </div>
  )
}
