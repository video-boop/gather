import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { loadTeamsAccess } from '@/lib/teams-entitlement'
import { createOrganization } from './actions'

export default async function ChurchesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect('/')
  const service = createServiceClient()
  const [{ data: memberships }, teams] = await Promise.all([
    service.from('organization_members').select('organization_id,role').eq('user_id', user.id),
    loadTeamsAccess(service, user.id),
  ])
  const organizationIds = (memberships ?? []).map(item => item.organization_id)
  const { data: organizations } = organizationIds.length
    ? await service.from('organizations').select('id,name,slug,description,billing_owner_id').in('id', organizationIds).order('name')
    : { data: [] }
  const status = await searchParams
  const ownedCount = (organizations ?? []).filter(organization => organization.billing_owner_id === user.id).length
  const canCreate = teams.enabled && ownedCount < teams.workspaceLimit
  const errors: Record<string, string> = {
    invalid: 'Enter a church name and a URL using lowercase letters, numbers, and hyphens.',
    taken: 'That church URL is already in use. Choose another.',
    teams: 'The Teams add-on is required to create a Gathering Place.',
    limit: 'Your account has reached its Gathering Place limit.',
    save: 'The Gathering Place could not be created. Please try again.',
  }

  return <div className="explore-page">
    <header className="explore-hero"><p className="explore-eyebrow">YOUR PEOPLE, YOUR PLACE</p><h1>Gathering Places</h1><p><strong>Find your people. Stay connected.</strong></p><p>Each Gathering Place is your group’s own little home within the community—a place to come together for conversations, events, resources, and what’s happening throughout the week.</p></header>
    {status.error && <p role="alert" className="form-error">{errors[status.error] ?? errors.save}</p>}
    <div className="explore-grid">
      {(organizations ?? []).map(organization => {
        const role = memberships?.find(item => item.organization_id === organization.id)?.role ?? 'member'
        return <Link className="explore-card" href={`/churches/${organization.slug}`} key={organization.id}>
          <div className="explore-card-top">GATHERING PLACE</div><h2>{organization.name}</h2>
          <p>{organization.description || 'Your group’s home for conversations, resources, and staying connected.'}</p>
          <div className="explore-card-footer"><span>{role}</span><span>Open Gathering Place →</span></div>
        </Link>
      })}
    </div>
    {!organizations?.length && <div className="explore-empty"><h2>No Gathering Places yet</h2><p>Create your own Gathering Place or accept an invitation from a team owner.</p></div>}
    {canCreate ? <section className="course-admin-section" style={{ marginTop: 28 }}><h2>Create a Gathering Place</h2><p>Starter includes the owner plus 10 sponsored teammates with free accounts. Training and Operations can be enabled for the whole Gathering Place.</p>
      <form action={createOrganization} className="course-admin-form">
        <label>Church or team name<input name="name" required minLength={2} maxLength={120} placeholder="Grace Community Production" /></label>
        <label>Gathering Place URL<input name="slug" required maxLength={80} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="grace-community" /><small>Lowercase letters, numbers, and hyphens.</small></label>
        <button className="btn btn-primary">Create Gathering Place</button>
      </form>
    </section> : <section className="upgrade-card" style={{ marginTop: 28, maxWidth: 620 }}><h4>{teams.enabled ? 'Gathering Place limit reached' : 'Gathering Place access required'}</h4><p>{teams.enabled ? `Your current account includes ${teams.workspaceLimit} Gathering Place${teams.workspaceLimit === 1 ? '' : 's'}.` : 'Gathering Place access unlocks a private team, Rooms, Sessions, and role management.'}</p><Link className="btn btn-primary" href="/upgrade?feature=teams">View Gathering Place options →</Link></section>}
  </div>
}
