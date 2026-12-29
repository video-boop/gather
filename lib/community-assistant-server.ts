import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
export async function assistantActivity(db: SupabaseClient) {
  const since = new Date(Date.now() - 7 * 86400000).toISOString()
  const { data: posts, error } = await db.from('posts')
    .select('id, body, space_id, created_at, comment_count')
    .is('deleted_at', null).gte('created_at', since)
    .order('created_at', { ascending: false }).limit(30)
  if (error) throw new Error('Activity unavailable')
  if (!posts?.length) return { since, posts: [] }
  const [{ data: spaces, error: spaceError }, { data: comments, error: commentError }] = await Promise.all([
    db.from('spaces').select('id, name, slug').in('id', posts.map(p => p.space_id).filter(Boolean)),
    db.from('comments').select('post_id, body').in('post_id', posts.map(p => p.id)).is('deleted_at', null).order('created_at', { ascending: false }).limit(60),
  ])
  if (spaceError || commentError) throw new Error('Activity unavailable')
  return { since, posts: posts.map((p, i) => {
    const space = spaces?.find(s => s.id === p.space_id)
    return {
      reference: `P${i + 1}`, body: p.body.slice(0, 1500), createdAt: p.created_at,
      group: space?.name ?? 'Community feed', href: space ? `/spaces/${space.slug}` : '/dashboard',
      replyCount: p.comment_count, replies: comments?.filter(c => c.post_id === p.id).slice(0, 5).map(c => c.body.slice(0, 500)) ?? [],
    }
  }) }
}
