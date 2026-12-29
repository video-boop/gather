'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import CommentSection from './CommentSection'
import PostComposer from './PostComposer'
import PostVideo from './PostVideo'
import RichContent from '@/components/editor/RichContent'
import Image from 'next/image'
import ReportContent from '@/components/moderation/ReportContent'

interface Post {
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
  author: { id?: string; first_name: string; last_name: string; avatar_url: string | null; role: string | null; username?: string | null } | null
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  if (hrs < 24 * 7) return `${Math.floor(hrs / 24)}d ago`
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

export default function PostCard({ post, index, currentUserId, initiallyShowComments = false }: {
  post: Post
  index: number
  currentUserId: string
  initiallyShowComments?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const router = useRouter()
  const [likes, setLikes] = useState(post.reaction_count)
  const [liked, setLiked] = useState(post.liked)
  const [savingLike, setSavingLike] = useState(false)
  const [reactionError, setReactionError] = useState('')
  const [showComments, setShowComments] = useState(initiallyShowComments)
  const [commentCount, setCommentCount] = useState(post.comment_count)
  const supabase = createClient()

  const authorName = post.author
    ? `${post.author.first_name} ${post.author.last_name}`.trim()
    : 'Anonymous'

  const initials = post.author
    ? `${post.author.first_name?.[0] ?? ''}${post.author.last_name?.[0] ?? ''}`.toUpperCase()
    : '?'

  const profileHref = post.author?.username
    ? `/profile/${post.author.username}`
    : post.author?.id ? `/profile/${post.author.id}` : '#'

  async function handleLike() {
    if (savingLike) return
    setSavingLike(true)
    setReactionError('')
    try {
      const result = liked
        ? await supabase.from('reactions').delete().eq('user_id', currentUserId).eq('post_id', post.id)
        : await supabase.from('reactions').insert({ user_id: currentUserId, post_id: post.id, reaction_type: 'like' })
      if (result.error && result.error.code !== '23505') throw result.error
      const [{ data: saved, error }, { data: current, error: countError }] = await Promise.all([
        supabase.from('reactions').select('id').eq('user_id', currentUserId).eq('post_id', post.id).maybeSingle(),
        supabase.from('posts').select('reaction_count').eq('id', post.id).single(),
      ])
      if (error || countError || !current) throw new Error('Could not refresh reactions')
      setLiked(Boolean(saved))
      setLikes(current.reaction_count)
    } catch {
      setReactionError('Could not update your like. Please try again.')
    } finally {
      setSavingLike(false)
    }
  }

  async function handleDelete() {
    if (deleting) return
    setDeleting(true)
    setDeleteError('')
    try {
      const response = await fetch(`/api/posts/${post.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Could not delete this post. Please try again.')
      setDeleted(true)
      router.refresh()
    } catch {
      setDeleteError('Could not delete this post. Please try again.')
    } finally {
      setDeleting(false)
    }
  }

  if (deleted) return <p role="status">Post deleted.</p>

  return (
    <div className="post" style={{ animationDelay: `${index * 0.07}s`, animation: 'postIn 0.4s ease forwards' }}>
      <div className="post-header">
        <Link href={profileHref} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="avatar md" style={{ flexShrink: 0 }}>
            {post.author?.avatar_url
              ? <img src={post.author.avatar_url} alt={initials} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
              : initials}
          </div>
          <div className="post-meta">
            <p>{authorName}</p>
            <span>{post.author?.role?.replace(/_/g, ' ') ?? 'Member'}</span>
          </div>
        </Link>
        <span className="post-time" style={{ marginLeft: 'auto' }}>{timeAgo(post.created_at)}</span>
      </div>

      {!post.space && <span className="post-space-tag">Profile · Community members</span>}
      {post.space && (
        <Link href={`/spaces/${post.space.slug}`}>
          <span className="post-space-tag">{post.space.name}</span>
        </Link>
      )}

      {editing ? <PostComposer userId={currentUserId} existing={post} onDone={() => setEditing(false)} /> : <>
        <RichContent content={post.content} fallback={post.body} />
        <PostVideo key={post.body} body={post.body} />
        <div className="post-photo-grid">{post.image_paths?.map((path, i) => <a key={path} href={`/api/post-images/${path}`} target="_blank" rel="noopener noreferrer"><Image src={`/api/post-images/${path}`} alt={`Post photo ${i + 1}`} width={800} height={600} unoptimized /></a>)}</div>
        {post.author?.id === currentUserId && <button className="tool-btn" onClick={() => { setConfirmDelete(false); setDeleteError(''); setEditing(true) }}>Edit post</button>}
      </>}

      {editing && post.author?.id === currentUserId && <div style={{ marginTop: 10 }}>
        {!confirmDelete ? <button className="tool-btn" onClick={() => setConfirmDelete(true)}>Delete post</button> : <div role="group" aria-label="Confirm post deletion">
          <p>Delete this post? It will disappear from your profile, feeds, and its Room.</p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
            <button className="tool-btn" disabled={deleting} onClick={() => setConfirmDelete(false)}>Cancel</button>
            <button className="tool-btn" style={{ color: '#f87171' }} disabled={deleting} onClick={handleDelete}>{deleting ? 'Deleting…' : 'Yes, delete post'}</button>
          </div>
        </div>}
        {deleteError && <p role="alert">{deleteError}</p>}
      </div>}

      <div className="post-actions">
        <button className={`action-btn${liked ? ' liked' : ''}`} onClick={handleLike} disabled={savingLike} aria-pressed={liked} aria-label={liked ? 'Unlike post' : 'Like post'}>
          ♡ <span className="action-count">{likes}</span>
        </button>
        <div className="post-divider" />
        <button className="action-btn" onClick={() => setShowComments(s => !s)}>
          ◎ <span className="action-count">{commentCount}</span>
        </button>
        <div className="post-divider" />
        <Link className="action-btn" href={`/posts/${post.id}`}>↗ Open post</Link>
      </div>

      {post.author?.id && post.author.id !== currentUserId && <ReportContent reporterId={currentUserId} postId={post.id} />}

      {reactionError && <p role="alert" style={{ color: '#f87171', fontSize: 12 }}>{reactionError}</p>}

      {showComments && (
        <CommentSection
          postId={post.id}
          currentUserId={currentUserId}
          onCountChange={setCommentCount}
        />
      )}
    </div>
  )
}
