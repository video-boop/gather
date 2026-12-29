import { accountStatus } from '@/lib/invitations'
import { requireAdmin } from '@/lib/auth/admin'
import InviteMember from '@/components/admin/InviteMember'
import UsersTable from './UsersTable'

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ tier?: string; q?: string }>
}) {
  const { tier, q } = await searchParams
  const { service: supabase, user: currentUser } = await requireAdmin()

  const [{ data: profiles }, { data: memberships }] = await Promise.all([
    supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase
      .from('memberships')
      .select('user_id, tier, status, billing_cycle, current_period_end, stripe_customer_id, stripe_subscription_id'),
  ])

  const { data: audit } = await supabase.from('staff_role_audit')
    .select('id, actor_id, target_id, previous_role, new_role, created_at')
    .order('created_at', { ascending: false }).limit(20)
  const names = new Map((profiles ?? []).map(p => [p.id, `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() || 'Unnamed member']))

  const authAccounts = new Map<string, { email: string; account_status: string }>()
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw new Error('Could not load account confirmation status.')
    for (const account of data.users) authAccounts.set(account.id, { email: account.email ?? '', account_status: accountStatus(account) })
    if (data.users.length < 1000) break
  }

  const membershipMap = Object.fromEntries(
    (memberships ?? []).map(m => [m.user_id, m])
  )
  const users = (profiles ?? []).map(p => ({
    ...p,
    ...(authAccounts.get(p.id) ?? { email: '', account_status: 'Unknown' }),
    memberships: membershipMap[p.id] ?? null,
  }))

  const filtered = users.filter((u) => {
    const m = u.memberships
    if (tier && tier !== 'all' && (m?.tier ?? 'free') !== tier) return false
    if (q) {
      const search = q.toLowerCase()
      const name = `${u.first_name} ${u.last_name} ${u.email}`.toLowerCase()
      if (!name.includes(search)) return false
    }
    return true
  })

  return (
    <div style={{ padding: '32px 28px 60px' }}>
      <div className="feed-header">
        <h1 className="feed-title">User <span>Management</span></h1>
      </div>
      <p>Admin: full management access. Moderator: posts and spaces. Course manager: courses and lessons. Member: no management access. Staff permissions are separate from paid membership tiers.</p>
      <InviteMember />
      <UsersTable currentUserId={currentUser.id} users={filtered} initialTier={tier ?? 'all'} initialQ={q ?? ''} />
      <section className="course-admin-section"><h2>Recent permission changes</h2>
        {audit?.length ? <ul>{audit.map(entry => <li key={entry.id}>{names.get(entry.actor_id) ?? 'Former member'} changed {names.get(entry.target_id) ?? 'Former member'} from {entry.previous_role.replace('_', ' ')} to {entry.new_role.replace('_', ' ')} · {new Date(entry.created_at).toLocaleString('en-US')}</li>)}</ul> : <p>No permission changes recorded yet.</p>}
      </section>
    </div>
  )
}
