'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export default function MessageComposer({ recipientId }: { recipientId: string }) {
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  return <form className="message-composer" onSubmit={async event => {
    event.preventDefault()
    if (!body.trim() || busy) return
    setBusy(true); setError('')
    try {
      const response = await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipientId, body }) })
      if (!response.ok) {
        const result = await response.json()
        throw new Error(result.error || 'Could not send your message.')
      }
      setBody(''); router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not send your message.') }
    finally { setBusy(false) }
  }}>
    <label htmlFor="message-body">Your message</label>
    <textarea id="message-body" value={body} onChange={event => setBody(event.target.value)} maxLength={2000} rows={4} placeholder="Write a private message…" required />
    <div className="message-composer-actions"><span>{body.length}/2000</span><button className="btn btn-primary" type="submit" disabled={busy || !body.trim()}>{busy ? 'Sending…' : 'Send message'}</button></div>
    {error && <p role="alert">{error}</p>}
  </form>
}
