'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { EVENT_CATEGORIES, EVENT_FORMATS } from '@/lib/validation'
import { categoryLabel, formatLabel } from '@/lib/events'

export default function EventSubmissionForm() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const payload = Object.fromEntries(form.entries())
    try {
      const response = await fetch('/api/events/submissions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, duration_minutes: Number(payload.duration_minutes), scheduled_at: new Date(String(payload.scheduled_at)).toISOString() }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Could not submit this Gathering.')
      setOpen(false)
      router.push('/events?submitted=1')
      router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not submit this Gathering.') }
    finally { setSaving(false) }
  }

  return <div className="event-submit-wrap">
    <button className="btn btn-primary" type="button" onClick={() => setOpen(value => !value)}>{open ? 'Close form' : '+ Submit a Gathering'}</button>
    <p>Community submissions are reviewed before publishing.</p>
    {open && <form className="event-submit-form" onSubmit={submit}>
      <h2>Suggest a Gathering</h2>
      <div className="event-submit-grid">
        <label>Gathering name<input name="title" required maxLength={200} /></label>
        <label>Organizer<input name="organizer_name" maxLength={160} /></label>
        <label>Starts at<input name="scheduled_at" type="datetime-local" required /></label>
        <label>Duration (minutes)<input name="duration_minutes" type="number" defaultValue="90" min="1" max="1440" required /></label>
        <label>Category<select name="category" defaultValue="technology">{EVENT_CATEGORIES.map(item => <option key={item} value={item}>{categoryLabel(item)}</option>)}</select></label>
        <label>Format<select name="event_format" defaultValue="in_person">{EVENT_FORMATS.map(item => <option key={item} value={item}>{formatLabel(item)}</option>)}</select></label>
        <label>Venue<input name="venue_name" maxLength={200} /></label>
        <label>City<input name="city" maxLength={120} /></label>
        <label>State / region<input name="region" maxLength={120} /></label>
        <label>Country<input name="country" maxLength={120} /></label>
        <label>Latitude (optional)<input name="latitude" type="number" min="-90" max="90" step="any" /></label>
        <label>Longitude (optional)<input name="longitude" type="number" min="-180" max="180" step="any" /></label>
        <label className="event-submit-wide">Public registration URL<input name="registration_url" type="url" placeholder="https://…" /></label>
        <label className="event-submit-wide">Gathering image URL<input name="image_url" type="url" placeholder="https://…" /></label>
        <label className="event-submit-wide">Description<textarea name="description" rows={4} maxLength={10000} /></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Submitting…' : 'Send for review'}</button>
    </form>}
  </div>
}
