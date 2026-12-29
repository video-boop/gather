'use client'

import { useState } from 'react'
import Link from 'next/link'
import { requestJson } from '@/lib/http'

type Report = {
  id: string; post_id: string; comment_id: string | null; reason: string; details: string | null
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed'; resolution_note: string | null; created_at: string
  reporter: { first_name: string; last_name: string } | null
  assigned: { first_name: string; last_name: string } | null
  targetBody: string; targetDeleted: boolean; spaceName: string | null
}

const labels: Record<string, string> = { spam: 'Spam or promotion', harassment: 'Harassment or bullying', inappropriate: 'Inappropriate content', misinformation: 'Misinformation', privacy: 'Privacy concern', other: 'Something else' }

export default function ReportQueue({ reports }: { reports: Report[] }) {
  const [items, setItems] = useState(reports)
  const [filter, setFilter] = useState<'active' | 'resolved' | 'all'>('active')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const visible = items.filter(report => filter === 'all' || (filter === 'active' ? ['open', 'reviewing'].includes(report.status) : ['resolved', 'dismissed'].includes(report.status)))

  async function act(report: Report, action: 'reviewing' | 'resolve' | 'dismiss' | 'remove') {
    if (busy || (action === 'remove' && !window.confirm('Remove the reported content and resolve this report?'))) return
    setBusy(report.id); setError('')
    try {
      const result = await requestJson(`/api/admin/reports/${report.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, note: notes[report.id] ?? '' }) })
      setItems(current => current.map(item => item.id === report.id ? { ...item, status: result.status, targetDeleted: action === 'remove' || item.targetDeleted, resolution_note: notes[report.id] || item.resolution_note } : item))
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not update this report.') }
    finally { setBusy(null) }
  }

  return <div className="report-queue">
    <div className="report-filters" aria-label="Filter reports">{(['active', 'resolved', 'all'] as const).map(value => <button type="button" key={value} className={filter === value ? 'active' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value[0].toUpperCase() + value.slice(1)}</button>)}</div>
    {error && <p role="alert">{error}</p>}
    {visible.map(report => <article key={report.id} className="report-card">
      <header><div><strong>{labels[report.reason] ?? report.reason}</strong><span className={`report-status ${report.status}`}>{report.status}</span></div><time>{new Date(report.created_at).toLocaleString()}</time></header>
      <p><strong>Reported by:</strong> {report.reporter ? `${report.reporter.first_name} ${report.reporter.last_name}` : 'Former member'}{report.spaceName ? ` · ${report.spaceName}` : ''}</p>
      {report.assigned && report.status === 'reviewing' && <p><strong>Assigned to:</strong> {report.assigned.first_name} {report.assigned.last_name}</p>}
      <blockquote>{report.targetBody}</blockquote>
      {report.details && <p><strong>Member note:</strong> {report.details}</p>}
      {report.targetDeleted && <p className="moderation-removed">Content removed</p>}
      {report.resolution_note && <p><strong>Resolution:</strong> {report.resolution_note}</p>}
      {['open', 'reviewing'].includes(report.status) && <>
        <label>Moderator note<textarea rows={2} maxLength={2000} value={notes[report.id] ?? ''} disabled={busy === report.id} onChange={event => setNotes(current => ({ ...current, [report.id]: event.target.value }))} /></label>
        <div className="report-actions">
          <Link className="btn btn-outline" href={`/posts/${report.post_id}`}>Open discussion</Link>
          {report.status === 'open' && <button className="btn btn-outline" disabled={Boolean(busy)} onClick={() => act(report, 'reviewing')}>Start review</button>}
          {!report.targetDeleted && <button className="btn btn-outline danger" disabled={Boolean(busy)} onClick={() => act(report, 'remove')}>Remove content</button>}
          <button className="btn btn-outline" disabled={Boolean(busy)} onClick={() => act(report, 'dismiss')}>Dismiss</button>
          <button className="btn btn-primary" disabled={Boolean(busy)} onClick={() => act(report, 'resolve')}>{busy === report.id ? 'Saving…' : 'Resolve'}</button>
        </div>
      </>}
    </article>)}
    {!visible.length && <p className="empty-state">No reports in this view.</p>}
    <p className="attachment-hint">Showing the 200 most recent reports.</p>
  </div>
}
