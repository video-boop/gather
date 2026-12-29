'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function FollowMemberButton({ userId, memberId, initialFollowing, initialNotify = true }: {
  userId: string; memberId: string; initialFollowing: boolean; initialNotify?: boolean
}) {
  const [following, setFollowing] = useState(initialFollowing)
  const [notify, setNotify] = useState(initialNotify)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function toggle() {
    if (busy) return
    setBusy(true); setError('')
    const db = createClient()
    const result = following
      ? await db.from('member_follows').delete().eq('follower_id', userId).eq('followed_id', memberId)
      : await db.from('member_follows').insert({ follower_id: userId, followed_id: memberId })
    if (result.error) setError('Could not update your follow. Try again.')
    else { setFollowing(!following); setNotify(true) }
    setBusy(false)
  }
  async function toggleAlerts() {
    if (busy) return
    setBusy(true); setError('')
    const { error: saveError } = await createClient().from('member_follows')
      .update({ notify_posts: !notify }).eq('follower_id', userId).eq('followed_id', memberId)
    if (saveError) setError('Could not update alerts. Try again.')
    else setNotify(!notify)
    setBusy(false)
  }
  return <div className="member-follow-controls">
    <button type="button" className="btn btn-outline" onClick={toggle} disabled={busy} aria-pressed={following}>{following ? 'Following ✓' : 'Follow'}</button>
    {following && <button type="button" className="tool-btn" onClick={toggleAlerts} disabled={busy} aria-pressed={notify}>{notify ? 'Post alerts on' : 'Post alerts off'}</button>}
    {error && <span role="alert">{error}</span>}
  </div>
}
