'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
export default function NotificationPreferences({ userId, initial }: { userId: string; initial: { replies: boolean; mentions: boolean } }) {
 const [values, setValues] = useState(initial)
 const [busy, setBusy] = useState(false)
 const [message, setMessage] = useState('')
 return <details className="notification-preferences"><summary>Notification preferences</summary><p>Choose which new in-app notifications you receive. Existing notifications stay in your inbox.</p><form onSubmit={async e => {
   e.preventDefault(); setBusy(true); setMessage('')
   try {
    const { error } = await createClient().from('notification_preferences').upsert({ user_id: userId, ...values }).select('user_id').single()
    if (error) throw error
    setMessage('Preferences saved.')
   } catch { setMessage('Could not save your preferences. Please try again.') }
   finally { setBusy(false) }
 }}><label><input type="checkbox" checked={values.replies} disabled={busy} onChange={e => setValues({ ...values, replies: e.target.checked })} /> Replies to my posts</label><label><input type="checkbox" checked={values.mentions} disabled={busy} onChange={e => setValues({ ...values, mentions: e.target.checked })} /> Mentions of me in posts</label><button className="post-btn" disabled={busy}>{busy ? 'Saving…' : 'Save preferences'}</button><p role="status">{message}</p></form><p className="attachment-hint">These controls apply to the in-app inbox. Email notifications are not enabled yet.</p></details>
}
