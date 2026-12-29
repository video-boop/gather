'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { EVENT_CATEGORIES, EVENT_FORMATS, TIERS } from '@/lib/validation'
import { categoryLabel, eventLocation, formatLabel } from '@/lib/events'

type Host = { id: string; first_name: string; last_name: string }
export type ManagedEvent = {
  id: string; title: string; description: string | null; scheduled_at: string;
  duration_minutes: number; min_tier: string; status: string; host_id: string | null;
  join_url: string | null; replay_url: string | null; replay_expires_at: string | null;
  category: string; event_format: 'in_person' | 'online' | 'hybrid'; organizer_name: string;
  venue_name: string | null; city: string | null; region: string | null; country: string | null;
  latitude: number | null; longitude: number | null; registration_url: string | null; image_url: string | null;
  profiles: Host | null; event_registrations: { count: number }[];
}
const emptyForm = {
  title: '', description: '', scheduled_at: '', duration_minutes: '90', min_tier: 'free',
  status: 'upcoming', join_url: '', replay_url: '', replay_expires_at: '', host_id: '',
  category: 'technology', event_format: 'online', organizer_name: '', venue_name: '', city: '', region: '', country: '',
  latitude: '', longitude: '', registration_url: '', image_url: '',
}
function localDate(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export default function EventsManager({ events, profiles, currentUserId }: {
  events: ManagedEvent[]; profiles: Host[]; currentUserId: string;
}) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ ...emptyForm, host_id: currentUserId })
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  function openEdit(event?: ManagedEvent) {
    setError('')
    setEditingId(event?.id ?? null)
    setForm(event ? {
      title: event.title, description: event.description ?? '', scheduled_at: localDate(event.scheduled_at),
      duration_minutes: String(event.duration_minutes ?? 90), min_tier: event.min_tier ?? 'free',
      status: event.status ?? 'upcoming', join_url: event.join_url ?? '', replay_url: event.replay_url ?? '',
      replay_expires_at: localDate(event.replay_expires_at), host_id: event.host_id ?? currentUserId,
      category: event.category ?? 'technology', event_format: event.event_format ?? 'online', organizer_name: event.organizer_name ?? '',
      venue_name: event.venue_name ?? '', city: event.city ?? '', region: event.region ?? '', country: event.country ?? '',
      latitude: event.latitude === null ? '' : String(event.latitude), longitude: event.longitude === null ? '' : String(event.longitude),
      registration_url: event.registration_url ?? '', image_url: event.image_url ?? '',
    } : { ...emptyForm, host_id: currentUserId })
    setShowForm(true)
  }
  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch(editingId ? `/api/admin/events/${editingId}` : '/api/admin/events', {
        method: editingId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, duration_minutes: Number(form.duration_minutes),
          scheduled_at: new Date(form.scheduled_at).toISOString(),
          replay_expires_at: form.replay_expires_at ? new Date(form.replay_expires_at).toISOString() : null,
          latitude: form.latitude === '' ? null : Number(form.latitude), longitude: form.longitude === '' ? null : Number(form.longitude),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Could not save the Gathering.')
      setShowForm(false)
      router.refresh()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save the Gathering.') }
    finally { setSaving(false) }
  }
  async function handleDelete(id: string) {
    if (!confirm('Delete this Gathering? This cannot be undone.')) return
    setDeletingId(id)
    setError('')
    try {
      const res = await fetch(`/api/admin/events/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Could not delete this Gathering.')
      router.refresh()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not delete this Gathering.') }
    finally { setDeletingId(null) }
  }
  const field = (label: string, key: keyof typeof form, type = 'text', options?: readonly string[]) => (
    <label className="form-group" key={key}>{label}
      {options ? <select value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select> : <input type={type} value={form[key]} required={['title', 'scheduled_at', 'duration_minutes'].includes(key)}
        min={key === 'latitude' ? -90 : key === 'longitude' ? -180 : type === 'number' ? 1 : undefined}
        max={key === 'latitude' ? 90 : key === 'longitude' ? 180 : type === 'number' ? 1440 : undefined}
        step={key === 'latitude' || key === 'longitude' ? 'any' : undefined}
        onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />}
    </label>
  )
  return <>
    {error && <p role="alert" style={{ color: '#f87171', marginBottom: 16 }}>{error}</p>}
    <button className="btn btn-primary" onClick={() => openEdit()} style={{ marginBottom: 20 }}>+ Create Gathering</button>
    {showForm && <form onSubmit={handleSave} className="card" style={{ padding: 24, marginBottom: 20 }}>
      <h2>{editingId ? 'Edit Gathering' : 'New Gathering'}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginTop: 20 }}>
        {field('Title', 'title')}
        {field('Membership required', 'min_tier', 'text', TIERS)}
        <label className="form-group">Description<textarea rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></label>
        {field('Starts at (your local time)', 'scheduled_at', 'datetime-local')}
        {field('Duration in minutes', 'duration_minutes', 'number')}
        {field('Status', 'status', 'text', ['upcoming', 'live', 'ended'])}
        {field('Category', 'category', 'text', EVENT_CATEGORIES)}
        {field('Format', 'event_format', 'text', EVENT_FORMATS)}
        {field('Organizer', 'organizer_name')}
        {field('Venue', 'venue_name')}
        {field('City', 'city')}
        {field('State / region', 'region')}
        {field('Country', 'country')}
        {field('Latitude', 'latitude', 'number')}
        {field('Longitude', 'longitude', 'number')}
        {field('Public registration URL', 'registration_url', 'url')}
        {field('Gathering image URL', 'image_url', 'url')}
        <label className="form-group">Join / meeting URL<input type="url" placeholder="https://zoom.us/j/… or https://meet.google.com/…" value={form.join_url} onChange={e => setForm(f => ({ ...f, join_url: e.target.value }))} /><small>Visible only to registered members. Any HTTPS meeting or livestream platform works.</small></label>
        {field('Replay URL', 'replay_url', 'url')}
        {field('Free replay expires (your local time)', 'replay_expires_at', 'datetime-local')}
        <label className="form-group">Host<select value={form.host_id} onChange={e => setForm(f => ({ ...f, host_id: e.target.value }))}>
          {profiles.map(p => <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>)}
        </select></label>
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Gathering'}</button>
        <button className="btn btn-ghost" type="button" onClick={() => setShowForm(false)}>Cancel</button>
      </div>
    </form>}
    <div className="card" style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
        <thead><tr>{['Gathering', 'Type', 'Location', 'Membership', 'Host', 'Date', 'Status', 'Registrations', 'Actions'].map(h => <th key={h} style={{ padding: 12, textAlign: 'left' }}>{h}</th>)}</tr></thead>
        <tbody>{events.map(event => <tr key={event.id} style={{ borderTop: '1px solid var(--border)' }}>
          <td style={{ padding: 12 }}>{event.title}</td><td>{categoryLabel(event.category)} · {formatLabel(event.event_format)}</td><td>{eventLocation(event)}</td><td>{event.min_tier}</td>
          <td>{event.profiles?.first_name} {event.profiles?.last_name}</td>
          <td>{new Date(event.scheduled_at).toLocaleString()}</td><td>{event.status}</td>
          <td>{event.event_registrations?.[0]?.count ?? 0}</td>
          <td><button className="btn btn-ghost" onClick={() => openEdit(event)}>Edit</button>{' '}
            <button className="btn btn-ghost" disabled={deletingId === event.id} onClick={() => handleDelete(event.id)}>Delete</button></td>
        </tr>)}</tbody>
      </table>
      {!events.length && <p style={{ padding: 24 }}>No Gatherings yet.</p>}
    </div>
  </>
}
