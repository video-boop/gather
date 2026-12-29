'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export type OrganizationEvent = {
  id: string; title: string; description: string | null; scheduled_at: string; duration_minutes: number;
  status: string; join_url: string | null; replay_url: string | null; replay_expires_at: string | null;
  event_registrations: { count: number }[];
}

const emptyForm = { title: '', description: '', scheduled_at: '', duration_minutes: '60', status: 'upcoming', join_url: '', replay_url: '', replay_expires_at: '' }
function localDate(value: string | null) { if (!value) return ''; const date = new Date(value); return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }

export default function OrganizationEventsManager({ slug, events }: { slug: string; events: OrganizationEvent[] }) {
  const router = useRouter()
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function open(event?: OrganizationEvent) {
    setEditingId(event?.id ?? null); setError(''); setShowForm(true)
    setForm(event ? { title: event.title, description: event.description ?? '', scheduled_at: localDate(event.scheduled_at), duration_minutes: String(event.duration_minutes), status: event.status, join_url: event.join_url ?? '', replay_url: event.replay_url ?? '', replay_expires_at: localDate(event.replay_expires_at) } : emptyForm)
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const response = await fetch(`/api/organizations/${slug}/events${editingId ? `/${editingId}` : ''}`, { method: editingId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, duration_minutes: Number(form.duration_minutes), scheduled_at: new Date(form.scheduled_at).toISOString(), replay_expires_at: form.replay_expires_at ? new Date(form.replay_expires_at).toISOString() : null }) })
      const data = await response.json(); if (!response.ok) throw new Error(data.error ?? 'Could not save the Session.')
      setShowForm(false); router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save the Session.') }
    finally { setSaving(false) }
  }
  async function remove(id: string) {
    if (!confirm('Delete this Session? This cannot be undone.')) return
    const response = await fetch(`/api/organizations/${slug}/events/${id}`, { method: 'DELETE' })
    if (!response.ok) { const data = await response.json(); setError(data.error ?? 'Could not delete the Session.'); return }
    router.refresh()
  }
  return <><button className="btn btn-primary" onClick={() => open()} style={{ marginBottom: 20 }}>+ Create Session</button>{error && <p role="alert" className="form-error">{error}</p>}
    {showForm && <form onSubmit={save} className="course-admin-section"><h2>{editingId ? 'Edit Session' : 'New Session'}</h2><div className="course-admin-form"><label>Title<input required maxLength={200} value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} /></label><label>Description<textarea maxLength={10000} value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))} /></label><label>Starts at<input required type="datetime-local" value={form.scheduled_at} onChange={event => setForm(current => ({ ...current, scheduled_at: event.target.value }))} /></label><label>Duration in minutes<input required type="number" min={1} max={1440} value={form.duration_minutes} onChange={event => setForm(current => ({ ...current, duration_minutes: event.target.value }))} /></label><label>Status<select value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value }))}><option value="upcoming">Upcoming</option><option value="live">Live</option><option value="ended">Ended</option></select></label><label>Zoom, Google Meet, or join URL<input type="url" placeholder="https://meet.google.com/…" value={form.join_url} onChange={event => setForm(current => ({ ...current, join_url: event.target.value }))} /><small>Only registered Gathering Place members can see this link.</small></label><label>Replay URL<input type="url" value={form.replay_url} onChange={event => setForm(current => ({ ...current, replay_url: event.target.value }))} /></label><label>Replay expires<input type="datetime-local" value={form.replay_expires_at} onChange={event => setForm(current => ({ ...current, replay_expires_at: event.target.value }))} /></label><div style={{ display: 'flex', gap: 8 }}><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save Session'}</button><button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button></div></div></form>}
    <div className="explore-grid">{events.map(event => <div className="explore-card" key={event.id}><div className="explore-card-top">{event.status.toUpperCase()} · {event.event_registrations?.[0]?.count ?? 0} REGISTERED</div><h2>{event.title}</h2><p>{new Date(event.scheduled_at).toLocaleString()} · {event.duration_minutes} minutes</p><div className="explore-card-footer"><a href={`/events/${event.id}`}>View →</a><span><button className="btn btn-ghost btn-sm" onClick={() => open(event)}>Edit</button>{' '}<button className="btn btn-ghost btn-sm" onClick={() => remove(event.id)}>Delete</button></span></div></div>)}</div>
  </>
}
