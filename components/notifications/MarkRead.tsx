'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function MarkRead({ ids }: { ids: string[] }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  if (!ids.length) return null
  return <div style={{ padding: '0 24px 16px' }}>
    <button className="btn btn-ghost" disabled={loading} onClick={async () => {
      setLoading(true)
      setError('')
      try {
        const { error } = await createClient().from('notifications').update({ is_read: true }).in('id', ids)
        if (error) throw error
        router.refresh()
      } catch { setError('Could not mark notifications as read. Please try again.') }
      finally { setLoading(false) }
    }}>{loading ? 'Saving…' : 'Mark these notifications as read'}</button>
    {error && <p role="alert">{error}</p>}
  </div>
}
