'use client'

import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export default function SuspendedPage() {
  const router = useRouter()
  return <main style={{ maxWidth: 480, margin: '15vh auto', padding: 24 }}>
    <h1>Membership suspended</h1>
    <p style={{ margin: '20px 0' }}>Your community access has been suspended. Contact the community administrator for help.</p>
    <button className="btn btn-ghost" onClick={async () => {
      await createClient().auth.signOut()
      router.replace('/')
      router.refresh()
    }}>Sign out</button>
  </main>
}
