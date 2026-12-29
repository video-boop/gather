'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirmation) { setError('Passwords must match.'); return }
    setLoading(true)
    setError('')
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setError('This reset link has expired. Please request another.'); return }
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) { setError(updateError.message); return }
      await supabase.auth.signOut()
      setSaved(true)
    } catch { setError('Unable to update your password. Please try again.') }
    finally { setLoading(false) }
  }
  return <main style={{ maxWidth: 460, margin: '12vh auto', padding: 24 }}>
    <h1>Choose a new password</h1>
    {saved ? <p style={{ marginTop: 24 }}>Your password has been updated. <Link href="/">Sign in</Link></p> :
      <form onSubmit={submit} style={{ marginTop: 24 }}>
        <label className="form-group">New password<input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
        <label className="form-group">Confirm password<input required type="password" minLength={8} autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} /></label>
        {error && <p role="alert" style={{ color: '#f87171', marginBottom: 16 }}>{error}</p>}
        <button className="btn btn-primary" disabled={loading}>{loading ? 'Saving…' : 'Update password'}</button>
        <p style={{ marginTop: 20 }}><Link href="/forgot-password">Request another reset link</Link></p>
      </form>}
  </main>
}
