'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { FEED_PAGE_SIZE, loadPosts, type FeedPost } from '@/lib/feed'
import PostCard from './PostCard'

type FeedMode = 'rooms' | 'people' | 'all'

export default function PostFeed({ initialPosts, currentUserId, spaceId, followedSpaceIds, followedMemberIds, authorId, profileOnly }: { initialPosts: FeedPost[]; currentUserId: string; spaceId?: string; followedSpaceIds?: string[]; followedMemberIds?: string[]; authorId?: string; profileOnly?: boolean }) {
  const [posts, setPosts] = useState(initialPosts)
  const [more, setMore] = useState(initialPosts.length === FEED_PAGE_SIZE)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [client] = useState(createClient)
  const [mode, setMode] = useState<FeedMode>('all')
  const hasFeedFilter = !spaceId && !authorId && (followedSpaceIds !== undefined || followedMemberIds !== undefined)

  function activeFilter(nextMode = mode) {
    return nextMode === 'rooms' ? { spaceIds: followedSpaceIds ?? [] } : nextMode === 'people'
      ? { authorIds: followedMemberIds ?? [], profileOnly: true } : {}
  }

  async function switchMode(nextMode: FeedMode) {
    if (loading || nextMode === mode) return
    setLoading(true); setError('')
    try {
      const next = await loadPosts(client, activeFilter(nextMode))
      setPosts(next)
      setMore(next.length === FEED_PAGE_SIZE)
      setMode(nextMode)
    } catch { setError('Could not change the feed. Try again.') }
    finally { setLoading(false) }
  }

  async function loadMore() {
    if (loading || !more || !posts.length) return
    setLoading(true); setError('')
    try {
      const last = posts[posts.length - 1]
      const next = await loadPosts(client, { spaceId, authorId, profileOnly, ...activeFilter(), before: { created_at: last.created_at, id: last.id } })
      setPosts(current => [...current, ...next.filter(post => !current.some(item => item.id === post.id))])
      setMore(next.length === FEED_PAGE_SIZE)
    } catch { setError('Could not load older posts. Try again.') }
    finally { setLoading(false) }
  }

  return <div className="posts">
    {hasFeedFilter && <nav className="feed-tabs" aria-label="Choose posts to show">
      <button type="button" className={mode === 'people' ? 'active' : ''} aria-pressed={mode === 'people'} disabled={loading} onClick={() => switchMode('people')}>Following</button>
      <button type="button" className={mode === 'rooms' ? 'active' : ''} aria-pressed={mode === 'rooms'} disabled={loading} onClick={() => switchMode('rooms')}>My Rooms</button>
      <button type="button" className={mode === 'all' ? 'active' : ''} aria-pressed={mode === 'all'} disabled={loading} onClick={() => switchMode('all')}>Home Feed</button>
    </nav>}
    {posts.map((post, i) => <PostCard key={post.id} post={post} index={i} currentUserId={currentUserId} />)}
    {!posts.length && <p style={{ padding: 24 }}>{mode === 'people' ? 'Follow members in the directory to see their profile posts here.' : mode === 'rooms' ? 'No posts in your Rooms yet. Follow a Room or browse the Home Feed.' : 'No posts yet. Start a conversation with your community.'}</p>}
    <div style={{ padding: 24, textAlign: 'center' }}>
      {error && <p role="alert">{error}</p>}
      {more ? <button className="btn btn-outline" disabled={loading} onClick={loadMore}>{loading ? 'Loading…' : 'Load more posts'}</button> : posts.length > 0 && <p role="status">You’re all caught up.</p>}
    </div>
  </div>
}
