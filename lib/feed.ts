import type { SupabaseClient } from '@supabase/supabase-js'

export interface FeedPost {
  id: string
  body: string
  content?: import("@tiptap/react").JSONContent | null
  image_paths?: string[]
  updated_at?: string | null
  post_type: string
  created_at: string
  liked: boolean
  reaction_count: number
  comment_count: number
  space: { name: string; slug: string } | null
  author: { id: string; first_name: string; last_name: string; avatar_url: string | null; role: string | null; username: string | null } | null
}

export interface FeedFilter { postId?: string; spaceId?: string; spaceIds?: string[]; authorId?: string; authorIds?: string[]; profileOnly?: boolean; before?: { created_at: string; id: string } }
export const FEED_PAGE_SIZE = 20

export async function loadPosts(client: SupabaseClient, filter: FeedFilter = {}): Promise<FeedPost[]> {
  if (filter.spaceIds?.length === 0 || filter.authorIds?.length === 0) return []
  let query = client.from('posts')
    .select('id, body, content, image_paths, updated_at, post_type, created_at, reaction_count, comment_count, author_id, space_id')
    .is('deleted_at', null).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(FEED_PAGE_SIZE)
  if (filter.before) {
    const { created_at, id } = filter.before
    if (!/^\d{4}-\d{2}-\d{2}T[\d:.+-]+Z?$/.test(created_at) || !Number.isFinite(Date.parse(created_at)) || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid feed cursor.')
    query = query.or(`created_at.lt.${created_at},and(created_at.eq.${created_at},id.lt.${id})`)
  }
  if (filter.postId) query = query.eq('id', filter.postId)
  if (filter.spaceId) query = query.eq('space_id', filter.spaceId)
  if (filter.spaceIds) query = query.in('space_id', filter.spaceIds)
  if (filter.profileOnly) query = query.is('space_id', null)
  if (filter.authorId) query = query.eq('author_id', filter.authorId)
  if (filter.authorIds) query = query.in('author_id', filter.authorIds)
  const { data: posts, error } = await query
  if (error) throw new Error('Unable to load posts. Please try again.')
  if (!posts?.length) return []
  // These foreign keys reference auth.users, not profiles. Read through RLS separately.
  const [{ data: profiles, error: profileError }, { data: spaces, error: spaceError }] = await Promise.all([
    client.from('profiles').select('id, first_name, last_name, avatar_url, role, username').in('id', [...new Set(posts.map(p => p.author_id).filter(Boolean))]),
    client.from('spaces').select('id, name, slug').in('id', [...new Set(posts.map(p => p.space_id).filter(Boolean))]),
  ])
  if (profileError || spaceError) throw new Error('Unable to load post details. Please try again.')
  const { data: { user } } = await client.auth.getUser()
  const { data: reactions, error: reactionError } = user
    ? await client.from('reactions').select('post_id').eq('user_id', user.id).in('post_id', posts.map(p => p.id))
    : { data: [], error: null }
  if (reactionError) throw new Error('Unable to load reactions. Please try again.')
  const likedPosts = new Set(reactions?.map(r => r.post_id))
  return posts.map(post => ({ ...post, liked: likedPosts.has(post.id),
    author: profiles?.find(p => p.id === post.author_id) ?? null,
    space: spaces?.find(s => s.id === post.space_id) ?? null,
  }))
}
