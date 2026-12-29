'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/callback?next=/reset-password`,
      })
      setMessage(error ? 'Unable to send a reset link. Please try again later.' : 'If an account exists for that address, you’ll receive a password reset email.')
    } catch { setMessage('Unable to send a reset link. Please try again later.') }
    finally { setLoading(false) }
  }
  return <main style={{ maxWidth: 460, margin: '12vh auto', padding: 24 }}>
    <h1>Reset your password</h1>
    <form onSubmit={submit} style={{ marginTop: 24 }}>
      <label className="form-group">Email<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <button className="btn btn-primary" disabled={loading}>{loading ? 'Sending…' : 'Send reset link'}</button>
    </form>
    {message && <p role="status" style={{ margin: '20px 0' }}>{message}</p>}
    <Link href="/">Back to sign in</Link>
  </main>
}
