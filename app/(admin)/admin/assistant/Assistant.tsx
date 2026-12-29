'use client'
import { useState } from 'react'
import Link from 'next/link'
import { assistantTasks, type AssistantTask } from '@/lib/community-assistant'
type Result = { text: string; generatedAt: string; activity: { since: string; posts: { reference: string; body: string; group: string; href: string; replyCount: number }[] } }
export default function Assistant() {
  const [task, setTask] = useState<AssistantTask>('summary')
  const [brief, setBrief] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [draft, setDraft] = useState('')
  const [copied, setCopied] = useState(false)
  async function generate(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true); setError(''); setCopied(false)
    try {
      const response = await fetch('/api/admin/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task, brief }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not generate a draft.')
      setResult(data); setDraft(data.text)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not generate a draft.') }
    finally { setBusy(false) }
  }
  return <div style={{ maxWidth: 900, display: 'grid', gap: 24, marginTop: 24 }}>
    <form onSubmit={generate} className="card" style={{ padding: 24, display: 'grid', gap: 16 }}>
      <label className="form-group">How can I help?<select value={task} onChange={e => setTask(e.target.value as AssistantTask)} disabled={busy}>{Object.entries(assistantTasks).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="form-group">Your brief {task === 'course' ? '(required)' : '(optional)'}<textarea value={brief} onChange={e => setBrief(e.target.value)} maxLength={2000} rows={4} required={task === 'course'} placeholder="For example: a friendly discussion prompt for The Greenroom about preparing for Sunday." disabled={busy} /></label>
      <p style={{ fontSize: 13, color: 'var(--grey)' }}>Generate sends your brief and a limited sample of the last 7 days of posts and replies to Vercel AI Gateway. Account, email, and billing records are excluded. Content may still contain personal details written by members.</p>
      <p style={{ fontSize: 13 }}>Suggestions are for your review. Nothing is published or changed automatically. Drafts stay on this page until you leave or reload.</p>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Preparing suggestions…' : 'Generate suggestions'}</button>
      {error && <p role="alert" style={{ color: '#f87171' }}>{error}</p>}
    </form>
    {result && <section className="card" style={{ padding: 24 }}>
      <h2>Review and edit</h2><p style={{ color: 'var(--grey)', fontSize: 13 }}>Generated {new Date(result.generatedAt).toLocaleString()}. Verify details before sharing. Generating again replaces this draft.</p>
      <label className="form-group">Draft<textarea value={draft} onChange={e => { setDraft(e.target.value); setCopied(false) }} rows={18} style={{ width: '100%', marginTop: 12 }} /></label>
      <button className="btn btn-primary" onClick={async () => { try { await navigator.clipboard.writeText(draft); setCopied(true) } catch { setError('Could not copy. Select and copy the draft manually.') } }}>{copied ? 'Copied' : 'Copy edited draft'}</button>
      <p style={{ marginTop: 12 }}><Link href="/spaces">Open groups to publish after review →</Link></p>
      <details style={{ marginTop: 24 }}><summary>Activity used ({result.activity.posts.length} posts)</summary><p>Up to 30 recent posts, 60 recent replies total, and 5 replies per post. Text may be shortened. This is a sample, not a complete moderation review.</p>
        {result.activity.posts.map(p => <article key={p.reference} style={{ marginTop: 16 }}><strong>[{p.reference}] <Link href={p.href}>{p.group}</Link> · {p.replyCount} replies</strong><p style={{ whiteSpace: 'pre-wrap' }}>{p.body}</p></article>)}
        {!result.activity.posts.length && <p>No posts in the past 7 days. Suggestions use your brief only.</p>}
      </details>
    </section>}
  </div>
}
