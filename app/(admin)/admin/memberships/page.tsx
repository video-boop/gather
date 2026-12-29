import { requireAdmin } from '@/lib/auth/admin'
import { GATHERING_PLACE_PLANS, isGatheringPlacePlanKey, isGatheringPlaceStatus } from '@/lib/organizations'
import GatheringPlacePlanManager, { type ManagedGatheringPlacePlan } from './GatheringPlacePlanManager'

export default async function AdminMembershipsPage() {
  const { service: supabase } = await requireAdmin()

  const [{ data: memberships }, { data: profiles }, { data: organizations }, { data: organizationEntitlements }, { data: organizationMembers }] = await Promise.all([
    supabase.from('memberships').select('*').order('updated_at', { ascending: false }),
    supabase.from('profiles').select('id, first_name, last_name, role'),
    supabase.from('organizations').select('id,name,billing_owner_id').order('name'),
    supabase.from('organization_entitlements').select('organization_id,plan_key,status,source,sponsored_member_limit'),
    supabase.from('organization_members').select('organization_id,user_id'),
  ])

  const profileMap = Object.fromEntries((profiles ?? []).map(p => [p.id, p]))

  const all = memberships ?? []
  const paid = all.filter(m => m.tier !== 'free' && m.status === 'active')
  const community = paid.filter(m => m.tier === 'community')
  const training = paid.filter(m => m.tier === 'training')
  const mentorship = paid.filter(m => m.tier === 'mentorship')
  const pastDue = all.filter(m => m.status === 'past_due')
  const cancelled = all.filter(m => m.status === 'cancelled')

  const monthlyMRR = community.filter(m => m.billing_cycle === 'monthly').length * 19
    + training.filter(m => m.billing_cycle === 'monthly').length * 39
    + mentorship.filter(m => m.billing_cycle === 'monthly').length * 199
  const annualMRR = Math.round(
    (community.filter(m => m.billing_cycle === 'annual').length * 16
    + training.filter(m => m.billing_cycle === 'annual').length * 32
    + mentorship.filter(m => m.billing_cycle === 'annual').length * 166)
  )
  const gatheringPlaceMRR = (organizationEntitlements ?? []).filter(entitlement => entitlement.source === 'stripe' && ['active', 'trialing'].includes(entitlement.status)).reduce((sum, entitlement) => {
    const planKey = isGatheringPlacePlanKey(entitlement.plan_key) ? entitlement.plan_key : 'starter'
    return sum + GATHERING_PLACE_PLANS[planKey].monthlyPrice
  }, 0)
  const totalMRR = monthlyMRR + annualMRR + gatheringPlaceMRR

  const gatheringPlacePlans: ManagedGatheringPlacePlan[] = (organizations ?? []).map(organization => {
    const entitlement = organizationEntitlements?.find(item => item.organization_id === organization.id)
    const owner = profileMap[organization.billing_owner_id]
    return {
      id: organization.id,
      name: organization.name,
      ownerName: `${owner?.first_name ?? ''} ${owner?.last_name ?? ''}`.trim() || 'Owner',
      planKey: isGatheringPlacePlanKey(entitlement?.plan_key) ? entitlement.plan_key : 'starter',
      status: isGatheringPlaceStatus(entitlement?.status) ? entitlement.status : 'inactive',
      sponsoredMemberLimit: entitlement?.sponsored_member_limit ?? 10,
      source: entitlement?.source ?? 'not configured',
      memberCount: (organizationMembers ?? []).filter(member => member.organization_id === organization.id && member.user_id !== organization.billing_owner_id).length,
    }
  })

  const stats = [
    { label: 'Est. MRR', value: `$${totalMRR.toLocaleString()}`, sub: 'Monthly recurring' },
    { label: 'Active Paid', value: paid.length, sub: 'Subscriptions' },
    { label: 'Past Due', value: pastDue.length, sub: 'Need attention' },
    { label: 'Cancelled', value: cancelled.length, sub: 'All time' },
  ]

  const tierRows = [
    { label: 'Community', count: community.length, monthly: 19, annual: 16, color: 'rgba(99,68,232,0.15)', text: 'var(--purple)' },
    { label: 'Training', count: training.length, monthly: 39, annual: 32, color: 'rgba(99,68,232,0.25)', text: '#a78bfa' },
    { label: 'Mentorship', count: mentorship.length, monthly: 199, annual: 199, color: 'rgba(99,68,232,0.4)', text: '#c4b5fd' },
  ]

  return (
    <div style={{ padding: '32px 28px 60px' }}>
      <div className="feed-header">
        <h1 className="feed-title">Memberships <span>&amp; Revenue</span></h1>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12, marginBottom: 28 }}>
        {stats.map(s => (
          <div key={s.label} className="card" style={{ padding: 20 }}>
            <p style={{ fontSize: 11, color: 'var(--grey)', letterSpacing: '0.06em', marginBottom: 8 }}>{s.label.toUpperCase()}</p>
            <p style={{ fontSize: 28, fontWeight: 600 }}>{s.value}</p>
            <p style={{ fontSize: 11, color: 'var(--grey)', marginTop: 4 }}>{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Tier breakdown */}
      <div className="card" style={{ marginBottom: 20, padding: 20 }}>
        <p style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', marginBottom: 16 }}>TIER BREAKDOWN</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {tierRows.map(t => (
            <div key={t.label}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{t.label}</span>
                <span style={{ fontSize: 13, color: 'var(--grey)' }}>{t.count} members · ${t.monthly}/mo or ${t.annual}/mo annual</span>
              </div>
              <div style={{ height: 6, background: 'var(--surface)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{
                  height: '100%', borderRadius: 3,
                  width: paid.length > 0 ? `${(t.count / paid.length) * 100}%` : '0%',
                  background: t.text,
                  transition: 'width 0.4s ease',
                }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <GatheringPlacePlanManager plans={gatheringPlacePlans} />

      {/* Subscription list */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '0.5px solid var(--border)' }}>
          <p style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em' }}>ALL SUBSCRIPTIONS</p>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '0.5px solid var(--border)' }}>
                {['Member', 'Tier', 'Cycle', 'Status', 'Renews', 'Stripe'].map(h => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', color: 'var(--grey)' }}>
                    {h.toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {all.filter(m => m.tier !== 'free').map(m => (
                <tr key={m.user_id} style={{ borderBottom: '0.5px solid var(--border)' }}>
                  <td style={{ padding: '10px 16px' }}>
                    {profileMap[m.user_id]?.first_name} {profileMap[m.user_id]?.last_name}
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, fontWeight: 600, background: 'rgba(99,68,232,0.15)', color: 'var(--purple)' }}>
                      {m.tier?.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '10px 16px', color: 'var(--grey)', textTransform: 'capitalize' }}>{m.billing_cycle ?? '—'}</td>
                  <td style={{ padding: '10px 16px' }}>
                    <span style={{
                      fontSize: 10, padding: '2px 8px', borderRadius: 4, fontWeight: 600,
                      background: m.status === 'active' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.15)',
                      color: m.status === 'active' ? '#4ade80' : '#f87171',
                    }}>
                      {m.status?.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '10px 16px', color: 'var(--grey)', fontSize: 12 }}>
                    {m.current_period_end ? new Date(m.current_period_end).toLocaleDateString() : '—'}
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    {m.stripe_customer_id ? (
                      <a
                        href={`https://dashboard.stripe.com/customers/${m.stripe_customer_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: 11, color: 'var(--purple)' }}
                      >
                        Stripe ↗
                      </a>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
