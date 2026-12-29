'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type NotificationLevel = 'all' | 'highlights' | 'muted'

export default function FollowSpaceButton({ userId, spaceId, initialFollowing, initialNotificationLevel = 'highlights' }: { userId: string; spaceId: string; initialFollowing: boolean; initialNotificationLevel?: NotificationLevel }) {
  const [following, setFollowing] = useState(initialFollowing)
  const [notificationLevel, setNotificationLevel] = useState<NotificationLevel>(initialNotificationLevel)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [client] = useState(createClient)

  async function toggle() {
    if (saving) return
    setSaving(true); setError('')
    const result = following
      ? await client.from('space_follows').delete().eq('user_id', userId).eq('space_id', spaceId)
      : await client.from('space_follows').insert({ user_id: userId, space_id: spaceId, notification_level: notificationLevel })
    if (result.error) setError('Could not update this group. Try again.')
    else setFollowing(value => !value)
    setSaving(false)
  }

  async function changeNotificationLevel(next: NotificationLevel) {
    if (saving || next === notificationLevel) return
    setSaving(true); setError('')
    const { error: updateError } = await client.from('space_follows').update({ notification_level: next }).eq('user_id', userId).eq('space_id', spaceId)
    if (updateError) setError('Could not update notifications. Try again.')
    else setNotificationLevel(next)
    setSaving(false)
  }

  return <div className="space-follow">
    <button type="button" className="btn btn-outline" aria-pressed={following} disabled={saving} onClick={toggle}>
      {saving ? 'Saving…' : following ? '★ Following' : '☆ Follow group'}
    </button>
    {following && <label className="space-notification-level">
      <span>Group notifications</span>
      <select value={notificationLevel} disabled={saving} onChange={event => changeNotificationLevel(event.target.value as NotificationLevel)}>
        <option value="all">All activity</option>
        <option value="highlights">Highlights</option>
        <option value="muted">Muted</option>
      </select>
      <small>{notificationLevel === 'all' ? 'Every new post' : notificationLevel === 'highlights' ? 'New posts from staff' : 'No new-post alerts'}. Replies and mentions use your inbox settings.</small>
    </label>}
    {error && <p role="alert">{error}</p>}
  </div>
}
