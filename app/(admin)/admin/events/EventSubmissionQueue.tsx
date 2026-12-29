'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { categoryLabel, eventLocation, formatLabel } from '@/lib/events'

export type EventSubmission = {
  id: string; title: string; description: string; scheduled_at: string; duration_minutes: number;
  category: string; event_format: 'in_person' | 'online' | 'hybrid'; organizer_name: string;
  venue_name: string | null; city: string | null; region: string | null; country: string | null;
  registration_url: string | null; image_url: string | null; created_at: string;
  submitter: { first_name: string; last_name: string } | null;
}

export default function EventSubmissionQueue({ submissions }: { submissions: EventSubmission[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function review(id: string, decision: 'approved' | 'rejected') {
    setBusy(id)
    setError('')
    try {
      const response = await fetch(`/api/admin/event-submissions/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decision }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Could not review this submission.')
      router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not review this submission.') }
    finally { setBusy(null) }
  }

  return <section className="admin-event-submissions">
    <header><div><p className="events-eyebrow">GATHERING SUBMISSIONS</p><h2>Pending review</h2></div><span className="badge badge-purple">{submissions.length} pending</span></header>
    <p>Member suggestions stay private until an administrator approves them.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="admin-submission-grid">
      {submissions.map(submission => <article className="card admin-submission-card" key={submission.id}>
        <div className="event-card-badges"><span className="badge badge-purple">{categoryLabel(submission.category)}</span><span className="badge badge-grey">{formatLabel(submission.event_format)}</span></div>
        <h3>{submission.title}</h3>
        <p>{new Date(submission.scheduled_at).toLocaleString()} · {submission.duration_minutes} minutes</p>
        <p>{eventLocation(submission)}</p>
        {submission.organizer_name && <p>Organizer: {submission.organizer_name}</p>}
        <p className="admin-submission-description">{submission.description || 'No description supplied.'}</p>
        <small>Submitted by {submission.submitter ? `${submission.submitter.first_name} ${submission.submitter.last_name}` : 'a member'} on {new Date(submission.created_at).toLocaleDateString()}</small>
        <div className="admin-submission-actions"><button className="btn btn-primary btn-sm" disabled={busy === submission.id} onClick={() => review(submission.id, 'approved')}>Approve &amp; publish</button><button className="btn btn-ghost btn-sm" disabled={busy === submission.id} onClick={() => review(submission.id, 'rejected')}>Reject</button>{submission.registration_url && <a href={submission.registration_url} target="_blank" rel="noopener noreferrer">Check registration page ↗</a>}</div>
      </article>)}
      {!submissions.length && <div className="card empty-state">No Gathering submissions are waiting for review.</div>}
    </div>
  </section>
}
