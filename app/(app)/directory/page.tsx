import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import FollowMemberButton from '@/components/members/FollowMemberButton'

export const dynamic = 'force-dynamic'

const roleLabel: Record<string, string> = {
  audio_engineer: 'Audio Engineer',
  camera_operator: 'Camera Operator',
  lighting_designer: 'Lighting Designer',
  broadcast_director: 'Broadcast Director',
  technical_director: 'Technical Director',
  worship_director: 'Worship Director',
  avl_volunteer: 'AVL Volunteer',
  production_pastor: 'Production Pastor',
  other: 'Member',
}

export default async function DirectoryPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: members, error } = await supabase
    .from('profiles')
    .select('id, first_name, last_name, role, church_name, location, avatar_url')
    .order('created_at', { ascending: false })
    .limit(48)

  if (error) throw new Error('Unable to load the member directory. Please try again.')
  const { data: follows } = await supabase.from('member_follows').select('followed_id,notify_posts').eq('follower_id', user!.id)

  return (
    <>
      <div className="feed-header">
        <h1 className="feed-title">Member <span>Directory</span></h1>
        <p style={{ fontSize: 12, color: 'var(--grey)' }}>{members?.length ?? 0} members</p>
      </div>

      <div style={{ padding: '20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
          {members?.map(m => {
            const initials = `${m.first_name?.[0] ?? ''}${m.last_name?.[0] ?? ''}`.toUpperCase()
            return (
              <div key={m.id} className="card" style={{ textAlign: 'center', padding: '20px 16px', color: 'inherit' }}>
                <Link href={`/profile/${m.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                <div className="avatar xl" style={{ margin: '0 auto 10px' }}>
                  {m.avatar_url ? <img src={m.avatar_url} alt={initials} /> : initials}
                </div>
                <p style={{ fontSize: 13, fontWeight: 500 }}>{m.first_name} {m.last_name}</p>
                <p style={{ fontSize: 11, color: 'var(--grey)', marginTop: 2 }}>
                  {roleLabel[m.role] ?? 'Member'}
                </p>
                {m.church_name && (
                  <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginTop: 4 }}>{m.church_name}</p>
                )}
                <p style={{ fontSize: 11, color: 'var(--purple)', marginTop: 12 }}>View profile →</p>
                </Link>
                {m.id !== user!.id && <div style={{ marginTop: 10 }}><FollowMemberButton userId={user!.id} memberId={m.id} initialFollowing={Boolean(follows?.find(f => f.followed_id === m.id))} initialNotify={follows?.find(f => f.followed_id === m.id)?.notify_posts ?? true} /></div>}
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
