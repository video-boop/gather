'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import ReportContent from '@/components/moderation/ReportContent'

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

export default function CommentSection({ postId, currentUserId, onCountChange }: {
  postId: string
  currentUserId: string
  onCountChange: (n: number) => void
}) {
  const [supabase] = useState(() => createClient())
  const [comments, setComments] = useState<{ id: string; body: string; author_id: string; created_at: string }[]>([])
  const [profiles, setProfiles] = useState<Record<string, { id: string; first_name: string; last_name: string; avatar_url: string | null }>>({})
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      const { data, error: loadError } = await supabase
        .from('comments')
        .select('id, body, author_id, created_at')
        .eq('post_id', postId)
        .is('deleted_at', null)
        .order('created_at', { ascending: true })
      if (loadError) { setError('Could not load replies. Refresh to try again.'); setLoading(false); return }
      setComments(data ?? [])
      onCountChange((data ?? []).length)

      if (data && data.length > 0) {
        const ids = [...new Set(data.map(c => c.author_id))]
        const { data: profileData } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, avatar_url')
          .in('id', ids)
        const map = Object.fromEntries((profileData ?? []).map(p => [p.id, p]))
        setProfiles(map)
      }
      setLoading(false)
    }
    load()
  }, [postId, onCountChange, supabase])

  async function submit(e: React.SyntheticEvent) {
    e.preventDefault()
    if (submitting || !body.trim()) return
    setSubmitting(true)
    setError('')
    try {
    const { data, error: saveError } = await supabase
      .from('comments')
      .insert({ post_id: postId, author_id: currentUserId, body: body.trim() })
      .select('id, body, author_id, created_at')
      .single()

    if (saveError) setError('Could not save your reply. Please try again.')
    if (data) {
      const newComments = [...comments, data]
      setComments(newComments)
      onCountChange(newComments.length)
      setBody('')

      const { data: profile } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, avatar_url')
        .eq('id', currentUserId)
        .single()
      if (profile) setProfiles(p => ({ ...p, [currentUserId]: profile }))
    }
    } catch {
      setError('Could not save your reply. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div style={{ padding: '12px 0', fontSize: 12, color: 'var(--grey)' }}>Loading…</div>

  return (
    <div style={{ borderTop: '0.5px solid var(--border)', paddingTop: 14, marginTop: 4 }}>
      {comments.map(c => {
        const author = profiles[c.author_id]
        const initials = author
          ? `${author.first_name?.[0] ?? ''}${author.last_name?.[0] ?? ''}`.toUpperCase()
          : '?'
        return (
          <div key={c.id} style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
            <div className="avatar" style={{ width: 28, height: 28, fontSize: 10, flexShrink: 0 }}>
              {author?.avatar_url
                ? <img src={author.avatar_url} alt={initials} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
                : initials}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', marginBottom: 2 }}>
                <span style={{ fontSize: 12, fontWeight: 500 }}>
                  {author ? `${author.first_name} ${author.last_name}` : 'Member'}
                </span>
                <span style={{ fontSize: 10, color: 'var(--grey)' }}>{timeAgo(c.created_at)}</span>
              </div>
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)', lineHeight: 1.5 }}>{c.body}</p>
              {c.author_id !== currentUserId && <ReportContent reporterId={currentUserId} postId={postId} commentId={c.id} />}
            </div>
          </div>
        )
      })}

      {error && <p role="alert" style={{ color: '#f87171', fontSize: 12 }}>{error}</p>}
      <form onSubmit={submit} style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <textarea
          value={body}
          onChange={e => setBody(e.target.value)}
          placeholder="Write a reply…"
          rows={1}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(e) } }}
          style={{
            flex: 1, resize: 'none', fontSize: 13, padding: '8px 12px',
            background: 'var(--surface)', border: '0.5px solid var(--border)',
            borderRadius: 6, color: 'var(--white)', fontFamily: 'var(--font-body)',
            lineHeight: 1.4,
          }}
        />
        <button
          type="submit"
          disabled={submitting || !body.trim()}
          style={{
            padding: '0 14px', fontSize: 12, borderRadius: 6, border: 'none',
            background: body.trim() ? 'var(--purple)' : 'var(--surface)',
            color: body.trim() ? 'var(--white)' : 'var(--grey)',
            cursor: body.trim() ? 'pointer' : 'default', fontFamily: 'var(--font-body)',
            transition: 'all 0.15s', alignSelf: 'flex-end', height: 36,
          }}
        >
          {submitting ? '…' : 'Reply'}
        </button>
      </form>
    </div>
  )
}
