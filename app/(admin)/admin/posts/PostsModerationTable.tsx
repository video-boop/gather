'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { requestJson } from '@/lib/http'

export default function PostsModerationTable({ posts, spaces, activeSpace }: {
  posts: { id: string; body: string; created_at: string; profiles: { first_name: string; last_name: string } | null; spaces: { name: string } | null }[]
  spaces: { id: string; name: string }[]
  activeSpace: string
}) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [, startTransition] = useTransition()
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [localPosts, setLocalPosts] = useState(posts)

  function filterBySpace(spaceId: string) {
    const params = spaceId !== 'all' ? `?space=${spaceId}` : ''
    startTransition(() => router.push(`/admin/posts${params}`))
  }

  async function deletePost(postId: string) {
    if (!confirm('Delete this post? This cannot be undone.')) return
    setDeletingId(postId)
    setError('')
    try {
      await requestJson(`/api/admin/posts/${postId}`, { method: 'DELETE' })
      setLocalPosts(p => p.filter(x => x.id !== postId))
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save changes.') }
    finally { setDeletingId(null) }
  }

  return (
    <>
      {error && <p role="alert" style={{ color: '#f87171', marginBottom: 16 }}>{error}</p>}
      {/* Space filter */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        <button
          onClick={() => filterBySpace('all')}
          style={{
            padding: '6px 14px', fontSize: 12, borderRadius: 6, border: '0.5px solid var(--border)',
            background: activeSpace === 'all' ? 'var(--purple)' : 'transparent',
            color: activeSpace === 'all' ? 'var(--white)' : 'var(--grey)',
            cursor: 'pointer', fontFamily: 'var(--font-body)',
          }}
        >
          All Spaces
        </button>
        {spaces.map((s) => (
          <button
            key={s.id}
            onClick={() => filterBySpace(s.id)}
            style={{
              padding: '6px 14px', fontSize: 12, borderRadius: 6, border: '0.5px solid var(--border)',
              background: activeSpace === s.id ? 'var(--purple)' : 'transparent',
              color: activeSpace === s.id ? 'var(--white)' : 'var(--grey)',
              cursor: 'pointer', fontFamily: 'var(--font-body)',
            }}
          >
            {s.name}
          </button>
        ))}
        <span style={{ fontSize: 12, color: 'var(--grey)', alignSelf: 'center' }}>{localPosts.length} posts</span>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '0.5px solid var(--border)' }}>
              {['Author', 'Space', 'Content', 'Posted', ''].map((h, i) => (
                <th key={i} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', color: 'var(--grey)' }}>
                  {h.toUpperCase()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {localPosts.map((post) => (
              <tr key={post.id} style={{ borderBottom: '0.5px solid var(--border)', opacity: deletingId === post.id ? 0.4 : 1 }}>
                <td style={{ padding: '12px 16px', whiteSpace: 'nowrap', fontWeight: 500 }}>
                  {post.profiles?.first_name} {post.profiles?.last_name}
                </td>
                <td style={{ padding: '12px 16px', color: 'var(--grey)', whiteSpace: 'nowrap', fontSize: 12 }}>
                  {post.spaces?.name ?? '—'}
                </td>
                <td style={{ padding: '12px 16px', maxWidth: 400 }}>
                  <p style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.5, fontSize: 12, color: 'var(--grey)' }}>
                    {post.body}
                  </p>
                </td>
                <td style={{ padding: '12px 16px', color: 'var(--grey)', fontSize: 12, whiteSpace: 'nowrap' }}>
                  {new Date(post.created_at).toLocaleDateString()}
                </td>
                <td style={{ padding: '12px 16px' }}>
                  <button
                    onClick={() => deletePost(post.id)}
                    disabled={deletingId === post.id}
                    style={{
                      padding: '4px 10px', fontSize: 11, border: '0.5px solid rgba(239,68,68,0.3)',
                      borderRadius: 4, cursor: 'pointer', background: 'transparent',
                      color: '#f87171', fontFamily: 'var(--font-body)',
                    }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {localPosts.length === 0 && (
              <tr>
                <td colSpan={5} style={{ padding: 40, textAlign: 'center', color: 'var(--grey)', fontSize: 13 }}>
                  No posts found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
