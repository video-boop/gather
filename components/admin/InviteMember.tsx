'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { requestJson } from '@/lib/http'
export default function InviteMember() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const router = useRouter()
  return <section className="course-admin-section"><h2>Invite a member</h2><p>Invitations create regular member accounts. After they accept, use the staff access selector to assign their permissions.</p><form className="course-admin-form" onSubmit={async event => {
    event.preventDefault(); setBusy(true); setError(''); setSent(false)
    try { await requestJson('/api/admin/invitations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }); setSent(true); setEmail(''); router.refresh() }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not send invitation.') }
    finally { setBusy(false) }
  }}><label>Email address<input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label><button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send invitation'}</button></form>{error && <div role="alert"><p>{error}</p>{error.startsWith('This account already exists.') && <p>Share the <Link href="/forgot-password" target="_blank" rel="noopener noreferrer">password recovery page</Link> with the member. They should request the email themselves.</p>}</div>}{sent && <p role="status">Invitation sent.</p>}</section>
}
