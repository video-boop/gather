import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth/admin'
import Link from 'next/link'

export default async function AdminOverviewPage() {
  const { service: supabase, role } = await requireAdmin('staff')
  if (role === 'moderator') redirect('/admin/posts')
  if (role === 'course_manager') redirect('/admin/courses')

  const [
    { count: totalMembers },
    { count: activeSubscriptions },
    { data: tierBreakdown },
    { data: recentSignups },
    { data: recentMemberships },
    { data: recentPosts },
  ] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('memberships').select('*', { count: 'exact', head: true }).eq('status', 'active').neq('tier', 'free'),
    supabase.from('memberships').select('tier').neq('tier', 'free').eq('status', 'active'),
    supabase.from('profiles')
      .select('id, first_name, last_name, role, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
    supabase.from('memberships').select('user_id, tier'),
    supabase.from('posts')
      .select('id, body, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
  ])

  const membershipByUser = Object.fromEntries(
    (recentMemberships ?? []).map(m => [m.user_id, m.tier])
  )

  const tierCounts = (tierBreakdown ?? []).reduce((acc: Record<string, number>, m) => {
    acc[m.tier] = (acc[m.tier] ?? 0) + 1
    return acc
  }, {})

  const communityCount = tierCounts['community'] ?? 0
  const trainingCount = tierCounts['training'] ?? 0
  const mentorshipCount = tierCounts['mentorship'] ?? 0

  const estimatedMRR =
    communityCount * 19 + trainingCount * 39 + mentorshipCount * 199

  const thisMonth = new Date()
  thisMonth.setDate(1)
  const newThisMonth = (recentSignups ?? []).filter(
    p => new Date(p.created_at) >= thisMonth
  ).length

  const stats = [
    { label: 'Total Members', value: totalMembers ?? 0, sub: `${newThisMonth} this month` },
    { label: 'Active Paid', value: activeSubscriptions ?? 0, sub: 'Subscriptions' },
    { label: 'Est. MRR', value: `$${estimatedMRR.toLocaleString()}`, sub: 'Monthly recurring' },
    { label: 'Community', value: communityCount, sub: `Training: ${trainingCount} · Mentorship: ${mentorshipCount}` },
  ]

  return (
    <div style={{ padding: '32px 28px 60px' }}>
      <div className="feed-header">
        <h1 className="feed-title">Admin <span>Overview</span></h1>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginBottom: 32 }}>
        {stats.map(s => (
          <div key={s.label} className="card" style={{ padding: 20 }}>
            <p style={{ fontSize: 11, color: 'var(--grey)', letterSpacing: '0.06em', marginBottom: 8 }}>{s.label.toUpperCase()}</p>
            <p style={{ fontSize: 30, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{s.value}</p>
            <p style={{ fontSize: 11, color: 'var(--grey)', marginTop: 4 }}>{s.sub}</p>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Recent signups */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '0.5px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em' }}>RECENT SIGNUPS</p>
            <Link href="/admin/users" style={{ fontSize: 11, color: 'var(--purple)' }}>View all →</Link>
          </div>
          {(recentSignups ?? []).map((p) => (
            <div key={p.id} style={{ padding: '10px 20px', borderBottom: '0.5px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <p style={{ fontSize: 13, fontWeight: 500 }}>{p.first_name} {p.last_name}</p>
                <p style={{ fontSize: 11, color: 'var(--grey)' }}>{p.role?.replace(/_/g, ' ') ?? 'No role'}</p>
              </div>
              <span style={{
                fontSize: 10, padding: '2px 8px', borderRadius: 4, fontWeight: 600, letterSpacing: '0.06em',
                background: (membershipByUser[p.id] ?? 'free') === 'free' ? 'rgba(255,255,255,0.06)' : 'rgba(99,68,232,0.15)',
                color: (membershipByUser[p.id] ?? 'free') === 'free' ? 'var(--grey)' : 'var(--purple)',
              }}>
                {(membershipByUser[p.id] ?? 'free').toUpperCase()}
              </span>
            </div>
          ))}
        </div>

        {/* Recent posts */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '0.5px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em' }}>RECENT POSTS</p>
            <Link href="/admin/posts" style={{ fontSize: 11, color: 'var(--purple)' }}>Moderate →</Link>
          </div>
          {(recentPosts ?? []).map((post) => (
            <div key={post.id} style={{ padding: '10px 20px', borderBottom: '0.5px solid var(--border)' }}>
              <p style={{ fontSize: 12, color: 'var(--grey)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {post.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
