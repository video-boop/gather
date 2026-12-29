'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const reasons = [
  ['spam', 'Spam or promotion'],
  ['harassment', 'Harassment or bullying'],
  ['inappropriate', 'Inappropriate content'],
  ['misinformation', 'Misinformation'],
  ['privacy', 'Privacy concern'],
  ['other', 'Something else'],
] as const

export default function ReportContent({ reporterId, postId, commentId }: { reporterId: string; postId: string; commentId?: string }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('spam')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true); setMessage('')
    const { error } = await createClient().from('content_reports').insert({
      reporter_id: reporterId,
      post_id: postId,
      comment_id: commentId ?? null,
      reason,
      details: details.trim() || null,
    })
    if (error?.code === '23505') setMessage('You already reported this content.')
    else if (error) setMessage('Could not send your report. Please try again.')
    else { setMessage('Report sent to the moderation team.'); setOpen(false); setDetails('') }
    setBusy(false)
  }

  return <div className="report-control">
    <button type="button" className="tool-btn" aria-expanded={open} onClick={() => { setOpen(value => !value); setMessage('') }}>Report</button>
    {open && <form className="report-form" onSubmit={submit}>
      <label>Reason<select value={reason} disabled={busy} onChange={event => setReason(event.target.value)}>{reasons.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Details (optional)<textarea rows={3} maxLength={1000} value={details} disabled={busy} onChange={event => setDetails(event.target.value)} /></label>
      <div><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button><button type="button" className="btn btn-outline" disabled={busy} onClick={() => setOpen(false)}>Cancel</button></div>
    </form>}
    {message && <p role="status" className="attachment-hint">{message}</p>}
  </div>
}
