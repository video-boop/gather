'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function AcceptInvitePage() {
  const started = useRef(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (started.current) return
    started.current = true
    async function accept() {
      const hash = new URLSearchParams(window.location.hash.slice(1))
      const access_token = hash.get('access_token')
      const refresh_token = hash.get('refresh_token')
      window.history.replaceState(null, '', window.location.pathname)
      if (!access_token || !refresh_token || hash.get('type') !== 'invite') {
        setError('This invitation is invalid or expired. Ask an administrator for help.')
        return
      }
      try {
        const supabase = createClient()
        const { error } = await supabase.auth.setSession({ access_token, refresh_token })
        if (error) throw error
        window.location.replace('/reset-password')
      } catch { setError('Could not accept this invitation. Ask an administrator for help.') }
    }
    void accept()
  }, [])
  return <main style={{ maxWidth: 460, margin: '12vh auto', padding: 24 }}><h1>Join the community</h1>{error ? <><p role="alert">{error}</p><Link href="/">Back to sign in</Link></> : <p role="status">Accepting your invitation…</p>}</main>
}
