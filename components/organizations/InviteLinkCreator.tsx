'use client'

import { useState } from 'react'

export default function InviteLinkCreator({ slug, sponsoredMemberCount, sponsoredMemberLimit }: { slug: string; sponsoredMemberCount: number; sponsoredMemberLimit: number }) {
  const [role, setRole] = useState('member')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [url, setUrl] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  async function createInvite() {
    setLoading(true); setError(''); setCopied(false); setUrl('')
    try {
      const response = await fetch(`/api/organizations/${slug}/invitations`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, role }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Could not create an invitation.')
      setUrl(data.url); setExpiresAt(data.expires_at)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create an invitation.') }
    finally { setLoading(false) }
  }

  async function copyInvite() {
    await navigator.clipboard.writeText(url)
    setCopied(true)
  }

  return <section className="course-admin-section"><h2>Invite a teammate</h2><p>Create a single-use link for one person. They can join with a free account; the invitation expires after seven days and is locked to their email address.</p><p className="tier-chip" style={{ display: 'inline-flex', marginTop: 12 }}>{sponsoredMemberCount} of {sponsoredMemberLimit} sponsored seats used</p>
    <div className="course-admin-form"><label>Name<input value={name} onChange={event => setName(event.target.value)} maxLength={120} placeholder="Alex Morgan" /></label><label>Email address<input type="email" required value={email} onChange={event => setEmail(event.target.value)} maxLength={320} placeholder="alex@example.com" /></label><label>Team role<select value={role} onChange={event => setRole(event.target.value)}><option value="member">Member</option><option value="trainer">Trainer</option><option value="admin">Administrator</option></select></label><button type="button" className="btn btn-primary" disabled={loading || !email} onClick={createInvite}>{loading ? 'Creating…' : 'Create invitation link'}</button></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {url && <div className="card" style={{ padding: 16, marginTop: 16 }}><strong>Invitation ready for {name || email}</strong><p style={{ overflowWrap: 'anywhere', marginTop: 8 }}>{url}</p><p style={{ color: 'var(--grey)', fontSize: 12, margin: '8px 0' }}>Expires {new Date(expiresAt).toLocaleString()}. Share this link privately with {email}.</p><button type="button" className="btn btn-ghost btn-sm" onClick={copyInvite}>{copied ? 'Copied ✓' : 'Copy link'}</button></div>}
  </section>
}
