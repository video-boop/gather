import Link from 'next/link'
import NotificationPreferences from '@/components/notifications/NotificationPreferences'
import MarkRead from '@/components/notifications/MarkRead'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function NotificationsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: rows, error } = await supabase
    .from('notifications')
    .select(`
      id, type, message, is_read, created_at, actor_id, post_id
    `)
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false })
    .limit(30)

  const { data: preferences, error: preferencesError } = await supabase.from('notification_preferences').select('replies,mentions').eq('user_id', user!.id).maybeSingle()
  if (preferencesError) throw new Error('Could not load notification preferences.')
  if (error) throw new Error('Could not load notifications.')
  const actorIds = [...new Set((rows ?? []).map(n => n.actor_id).filter(Boolean))]
  const { data: actors } = actorIds.length ? await supabase.from('profiles').select('id, first_name').in('id', actorIds) : { data: [] }
  const notifications = (rows ?? []).map(n => ({ ...n, actor: actors?.find(a => a.id === n.actor_id) ?? null }))
  const unread = notifications?.filter(n => !n.is_read).length ?? 0

  return (
    <>
      <div className="feed-header">
        <h1 className="feed-title">Notifications</h1>
        {unread > 0 && (
          <span style={{
            fontSize: 11, fontWeight: 500, background: 'var(--purple)',
            color: 'var(--white)', padding: '3px 10px', borderRadius: 10,
          }}>
            {unread} unread
          </span>
        )}
      </div>

      <NotificationPreferences userId={user!.id} initial={preferences ?? { replies: true, mentions: true }} />
      <MarkRead ids={notifications.filter(n => !n.is_read).map(n => n.id)} />
      <div style={{ padding: '8px 0 40px' }}>
        {notifications && notifications.length > 0
          ? notifications.map(n => (
              <div key={n.id} style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                padding: '14px 24px',
                borderBottom: '0.5px solid var(--border)',
                background: n.is_read ? 'transparent' : 'rgba(99,68,232,0.04)',
              }}>
                <div className="avatar sm" style={{ marginTop: 2, flexShrink: 0 }}>
                  {n.actor?.first_name?.[0] ?? '?'}
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13.5 }}>{n.type === 'mention' ? `${n.actor?.first_name ?? 'Someone'} mentioned you in a post.` : n.type === 'reply' ? `${n.actor?.first_name ?? 'Someone'} replied to your post.` : n.type === 'group_post' ? `${n.actor?.first_name ?? 'Someone'} shared ${n.message ?? 'a new post in a group you follow.'}` : n.type === 'member_post' ? `${n.actor?.first_name ?? 'Someone'} shared a new profile post.` : n.type === 'direct_message' ? `${n.actor?.first_name ?? 'Someone'} sent you a private message.` : n.message ?? 'New activity'}</p>{n.post_id && <Link href={`/posts/${n.post_id}`}>Open discussion →</Link>}{n.type === 'direct_message' && n.actor_id && <Link href={`/messages/${n.actor_id}`}>Open conversation →</Link>}
                  <p style={{ fontSize: 11, color: 'var(--grey)', marginTop: 3 }}>
                    {new Date(n.created_at).toLocaleDateString()}
                  </p>
                </div>
                {!n.is_read && (
                  <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--purple)', flexShrink: 0, marginTop: 6 }} />
                )}
              </div>
            ))
          : (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--grey)' }}>
              <p>No notifications yet.</p>
            </div>
          )
        }
      </div>
    </>
  )
}
