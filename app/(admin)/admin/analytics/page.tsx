import { requireAdmin } from '@/lib/auth/admin'

export const dynamic = 'force-dynamic'

const TIER_PRICES: Record<string, number> = {
  community: 9,
  training: 19,
  mentorship: 49,
}

const TIER_COLORS: Record<string, string> = {
  community: '#6344e8',
  training: '#a78bfa',
  mentorship: '#f59e0b',
  free: '#374151',
}

function groupByDay(items: { created_at: string }[], days = 30) {
  const now = new Date()
  const result: { date: string; count: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    result.push({ date: d.toISOString().slice(0, 10), count: 0 })
  }
  for (const item of items) {
    const key = item.created_at.slice(0, 10)
    const slot = result.find(r => r.date === key)
    if (slot) slot.count++
  }
  return result
}

function groupByMonth(items: { created_at: string }[], months = 12) {
  const now = new Date()
  const result: { month: string; label: string; count: number }[] = []
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const label = d.toLocaleDateString('en-US', { month: 'short' })
    result.push({ month: key, label, count: 0 })
  }
  for (const item of items) {
    const key = item.created_at.slice(0, 7)
    const slot = result.find(r => r.month === key)
    if (slot) slot.count++
  }
  return result
}

function BarChart({
  data,
  chartHeight = 80,
  barColor = '#6344e8',
  showLabels = false,
  labelInterval = 1,
}: {
  data: { label: string; value: number }[]
  chartHeight?: number
  barColor?: string
  showLabels?: boolean
  labelInterval?: number
}) {
  const max = Math.max(...data.map(d => d.value), 1)
  const vbWidth = data.length * 12
  const vbHeight = chartHeight + (showLabels ? 18 : 0)
  const barW = 8
  const gap = 4

  return (
    <svg
      viewBox={`0 0 ${vbWidth} ${vbHeight}`}
      style={{ width: '100%', height: chartHeight + (showLabels ? 24 : 0) }}
      preserveAspectRatio="none"
    >
      {data.map((d, i) => {
        const barH = Math.max((d.value / max) * chartHeight, d.value > 0 ? 2 : 0)
        const x = i * (barW + gap)
        const y = chartHeight - barH
        return (
          <g key={i}>
            <rect x={x} y={y} width={barW} height={barH} fill={barColor} rx={1.5} opacity={0.85} />
            {showLabels && i % labelInterval === 0 && (
              <text
                x={x + barW / 2}
                y={chartHeight + 13}
                textAnchor="middle"
                fontSize={7}
                fill="rgba(255,255,255,0.3)"
              >
                {d.label}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

function HorizBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0
  return (
    <div style={{ height: 6, background: 'var(--surface)', borderRadius: 3, overflow: 'hidden' }}>
      <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 3, transition: 'width 0.3s' }} />
    </div>
  )
}

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card" style={{ padding: 20 }}>
      <p style={{ fontSize: 10, color: 'var(--grey)', letterSpacing: '0.08em', marginBottom: 6 }}>{label.toUpperCase()}</p>
      <p style={{ fontSize: 28, fontWeight: 600, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{value}</p>
      {sub && <p style={{ fontSize: 11, color: 'var(--grey)', marginTop: 5 }}>{sub}</p>}
    </div>
  )
}

export default async function AnalyticsPage() {
  const { service: supabase } = await requireAdmin()

  const now = new Date()
  const thirtyDaysAgo = new Date(now)
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1)

  const [
    { data: allProfiles },
    { data: recentProfiles },
    { data: allMemberships },
    { data: recentPosts },
    { data: recentComments },
    { data: postsBySpace },
    { data: topPostersRaw },
    { data: allPostsMonthly },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, first_name, last_name, created_at')
      .gte('created_at', twelveMonthsAgo.toISOString()),
    supabase
      .from('profiles')
      .select('created_at')
      .gte('created_at', thirtyDaysAgo.toISOString()),
    supabase
      .from('memberships')
      .select('user_id, tier, billing_cycle, status, created_at'),
    supabase
      .from('posts')
      .select('author_id, created_at')
      .gte('created_at', thirtyDaysAgo.toISOString())
      .is('deleted_at', null),
    supabase
      .from('comments')
      .select('created_at')
      .gte('created_at', thirtyDaysAgo.toISOString())
      .is('deleted_at', null),
    supabase
      .from('posts')
      .select('space_id, space:spaces(name)')
      .is('deleted_at', null)
      .not('space_id', 'is', null),
    supabase
      .from('posts')
      .select('author_id')
      .gte('created_at', thirtyDaysAgo.toISOString())
      .is('deleted_at', null),
    supabase
      .from('posts')
      .select('created_at')
      .gte('created_at', twelveMonthsAgo.toISOString())
      .is('deleted_at', null),
  ])

  // Revenue
  const activePaid = (allMemberships ?? []).filter(m => m.status === 'active' && m.tier !== 'free')
  const tierCounts: Record<string, number> = {}
  for (const m of activePaid) {
    tierCounts[m.tier] = (tierCounts[m.tier] ?? 0) + 1
  }
  const mrr = Object.entries(tierCounts).reduce((sum, [tier, count]) => {
    return sum + (TIER_PRICES[tier] ?? 0) * count
  }, 0)
  const arr = mrr * 12

  // Members
  const signupsByMonth = groupByMonth(allProfiles ?? [])
  const signupsByDay = groupByDay(recentProfiles ?? [])
  const totalMembers = (allMemberships ?? []).length
  const totalPaid = activePaid.length
  const newThisMonth = (allProfiles ?? []).filter(p => {
    const d = new Date(p.created_at)
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  }).length

  // Activity
  const postsByDay = groupByDay(recentPosts ?? [])
  const commentsByDay = groupByDay(recentComments ?? [])
  const postsByMonth = groupByMonth(allPostsMonthly ?? [])
  const totalPosts30d = (recentPosts ?? []).length
  const totalComments30d = (recentComments ?? []).length

  // Top spaces
  const spaceMap: Record<string, { name: string; count: number }> = {}
  for (const post of postsBySpace ?? []) {
    const id = post.space_id
    const name = (Array.isArray(post.space) ? post.space[0] : post.space)?.name ?? 'Unknown'
    if (id) {
      spaceMap[id] = spaceMap[id] ?? { name, count: 0 }
      spaceMap[id].count++
    }
  }
  const topSpaces = Object.values(spaceMap).sort((a, b) => b.count - a.count).slice(0, 6)
  const maxSpaceCount = topSpaces[0]?.count ?? 1

  // Top contributors (by posts in last 30 days)
  const authorPostCounts: Record<string, number> = {}
  for (const p of topPostersRaw ?? []) {
    if (p.author_id) authorPostCounts[p.author_id] = (authorPostCounts[p.author_id] ?? 0) + 1
  }
  const topAuthorIds = Object.entries(authorPostCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([id]) => id)

  let topContributors: { name: string; count: number }[] = []
  if (topAuthorIds.length > 0) {
    const { data: contributorProfiles } = await supabase
      .from('profiles')
      .select('id, first_name, last_name')
      .in('id', topAuthorIds)
    topContributors = (contributorProfiles ?? []).map(p => ({
      name: `${p.first_name} ${p.last_name}`.trim(),
      count: authorPostCounts[p.id] ?? 0,
    })).sort((a, b) => b.count - a.count)
  }

  // Tier breakdown for revenue chart
  const tierBreakdown = [
    { label: 'Community', tier: 'community', count: tierCounts['community'] ?? 0, price: 9 },
    { label: 'Training', tier: 'training', count: tierCounts['training'] ?? 0, price: 19 },
    { label: 'Mentorship', tier: 'mentorship', count: tierCounts['mentorship'] ?? 0, price: 49 },
  ]
  const maxTierCount = Math.max(...tierBreakdown.map(t => t.count), 1)

  return (
    <div style={{ padding: '32px 28px 60px' }}>
      <div className="feed-header">
        <h1 className="feed-title">Platform <span>Analytics</span></h1>
      </div>

      {/* Top stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 28 }}>
        <StatCard label="Est. MRR" value={`$${mrr.toLocaleString()}`} sub={`$${arr.toLocaleString()} ARR`} />
        <StatCard label="Total Members" value={totalMembers} sub={`${newThisMonth} joined this month`} />
        <StatCard label="Paid Subscribers" value={totalPaid} sub={`${totalMembers - totalPaid} on free tier`} />
        <StatCard label="Activity (30d)" value={totalPosts30d + totalComments30d} sub={`${totalPosts30d} posts · ${totalComments30d} comments`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>

        {/* Revenue breakdown */}
        <div className="card" style={{ padding: 24 }}>
          <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--grey)', marginBottom: 16 }}>REVENUE BY TIER</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {tierBreakdown.map(t => (
              <div key={t.tier}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 500, color: TIER_COLORS[t.tier] }}>
                    {t.label}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--grey)' }}>
                    {t.count} × ${t.price} = <strong style={{ color: 'var(--white)' }}>${(t.count * t.price).toLocaleString()}/mo</strong>
                  </span>
                </div>
                <HorizBar value={t.count} max={maxTierCount} color={TIER_COLORS[t.tier]} />
              </div>
            ))}
          </div>
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '0.5px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11, color: 'var(--grey)' }}>Estimated MRR</span>
            <span style={{ fontSize: 18, fontWeight: 600, color: 'var(--purple)' }}>${mrr.toLocaleString()}</span>
          </div>
        </div>

        {/* Member signups (12 months) */}
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--grey)' }}>MEMBER GROWTH · 12 MONTHS</p>
            <span style={{ fontSize: 11, color: 'var(--grey)' }}>{totalMembers} total</span>
          </div>
          <div style={{ marginTop: 16 }}>
            <BarChart
              data={signupsByMonth.map(d => ({ label: d.label, value: d.count }))}
              chartHeight={90}
              barColor="#6344e8"
              showLabels={true}
              labelInterval={2}
            />
          </div>
        </div>

        {/* Post activity (30 days) */}
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--grey)' }}>POST ACTIVITY · 30 DAYS</p>
            <span style={{ fontSize: 11, color: 'var(--grey)' }}>{totalPosts30d} posts</span>
          </div>
          <div style={{ marginTop: 16 }}>
            <BarChart
              data={postsByDay.map(d => ({ label: d.date.slice(5), value: d.count }))}
              chartHeight={90}
              barColor="#a78bfa"
              showLabels={true}
              labelInterval={5}
            />
          </div>
          <div style={{ display: 'flex', gap: 16, marginTop: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 8, height: 8, borderRadius: 2, background: '#a78bfa' }} />
              <span style={{ fontSize: 11, color: 'var(--grey)' }}>{totalPosts30d} posts</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 8, height: 8, borderRadius: 2, background: '#6ee7b7' }} />
              <span style={{ fontSize: 11, color: 'var(--grey)' }}>{totalComments30d} replies</span>
            </div>
          </div>
        </div>

        {/* Comment activity (30 days) */}
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--grey)' }}>REPLY ACTIVITY · 30 DAYS</p>
            <span style={{ fontSize: 11, color: 'var(--grey)' }}>{totalComments30d} replies</span>
          </div>
          <div style={{ marginTop: 16 }}>
            <BarChart
              data={commentsByDay.map(d => ({ label: d.date.slice(5), value: d.count }))}
              chartHeight={90}
              barColor="#6ee7b7"
              showLabels={true}
              labelInterval={5}
            />
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* Top spaces */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '0.5px solid var(--border)' }}>
            <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--grey)' }}>TOP SPACES BY POSTS</p>
          </div>
          {topSpaces.length === 0 ? (
            <p style={{ padding: '24px 20px', fontSize: 13, color: 'var(--grey)' }}>No space data yet.</p>
          ) : (
            topSpaces.map((s, i) => (
              <div key={s.name} style={{ padding: '12px 20px', borderBottom: '0.5px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{s.name}</span>
                  <span style={{ fontSize: 12, color: 'var(--grey)' }}>{s.count} posts</span>
                </div>
                <HorizBar value={s.count} max={maxSpaceCount} color={i === 0 ? '#6344e8' : 'rgba(99,68,232,0.5)'} />
              </div>
            ))
          )}
        </div>

        {/* Top contributors */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '0.5px solid var(--border)' }}>
            <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--grey)' }}>TOP CONTRIBUTORS · 30 DAYS</p>
          </div>
          {topContributors.length === 0 ? (
            <p style={{ padding: '24px 20px', fontSize: 13, color: 'var(--grey)' }}>No activity yet.</p>
          ) : (
            topContributors.map((c, i) => (
              <div key={c.name} style={{ padding: '12px 20px', borderBottom: '0.5px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 11, color: 'var(--grey)', width: 16, textAlign: 'right' }}>#{i + 1}</span>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{c.name}</span>
                </div>
                <span style={{
                  fontSize: 11, padding: '2px 10px', borderRadius: 4, fontWeight: 600,
                  background: 'rgba(99,68,232,0.15)', color: 'var(--purple)',
                }}>
                  {c.count} post{c.count !== 1 ? 's' : ''}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Posts per month trend */}
      <div className="card" style={{ padding: 24, marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--grey)' }}>CONTENT VOLUME · 12 MONTHS</p>
          <span style={{ fontSize: 11, color: 'var(--grey)' }}>Posts published</span>
        </div>
        <div style={{ marginTop: 16 }}>
          <BarChart
            data={postsByMonth.map(d => ({ label: d.label, value: d.count }))}
            chartHeight={70}
            barColor="#f59e0b"
            showLabels={true}
            labelInterval={1}
          />
        </div>
      </div>
    </div>
  )
}
