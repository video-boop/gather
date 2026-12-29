import Link from 'next/link'
import GatheringPlaceActivity from '@/components/organizations/GatheringPlaceActivity'
import { requireOrganizationAccess } from '@/lib/auth/organizations'
import { canManageOrganization, canManageOrganizationTraining } from '@/lib/organizations'

export default async function OrganizationHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const { organization, role, service, teams } = await requireOrganizationAccess(slug)
  const [{ count: memberCount }, { count: courseCount }, { count: groupCount }] = await Promise.all([
    service.from('organization_members').select('user_id', { count: 'exact', head: true }).eq('organization_id', organization.id),
    service.from('courses').select('id', { count: 'exact', head: true }).eq('organization_id', organization.id),
    service.from('spaces').select('id', { count: 'exact', head: true }).eq('organization_id', organization.id).eq('is_active', true),
  ])
  return <div className="explore-page">
    <Link className="explore-text-link" href="/churches">← All Gathering Places</Link>
    <header className="explore-hero" style={{ borderColor: organization.brand_color || undefined, backgroundImage: organization.cover_url ? `linear-gradient(90deg, rgba(5,5,8,.94), rgba(5,5,8,.72)), url(${organization.cover_url})` : undefined, backgroundSize: 'cover', backgroundPosition: 'center' }}>{organization.logo_url && <div role="img" aria-label={`${organization.name} logo`} style={{ width: 72, height: 72, background: `center / contain no-repeat url(${organization.logo_url})`, marginBottom: 16, borderRadius: 12 }} />}<p className="explore-eyebrow">GATHERING PLACE</p><h1>{organization.name}</h1><p>{organization.description || 'Your group’s own little home within the community. Come together for conversations, events, resources, and what’s happening throughout the week.'}</p><p>Your role: <strong>{role}</strong> · <strong>{teams.planName}</strong> · Owner + {teams.sponsoredMemberLimit} sponsored members</p></header>
    <GatheringPlaceActivity organizationId={organization.id} slug={slug} timezone={organization.timezone || 'UTC'} />
    <div className="explore-grid">
      {teams.features.training ? <Link className="explore-card" href={`/churches/${slug}/training`}><div className="explore-card-top">DEVELOP VOLUNTEERS</div><h2>Training & lessons</h2><p>{courseCount ?? 0} custom courses. Build church-specific video training and track completion.</p><div className="explore-card-footer"><span>Private library</span><span>Open →</span></div></Link> : <Link className="explore-card" href={`/churches/${slug}/settings?upgrade=training`}><div className="explore-card-top">TRAINING ADD-ON</div><h2>Training & lessons</h2><p>Add custom courses, quizzes, pathways, assignments, and progress tracking for the whole team.</p><div className="explore-card-footer"><span>+$20/month</span><span>View plan →</span></div></Link>}
      <Link className="explore-card" href={`/churches/${slug}/team`}><div className="explore-card-top">YOUR PEOPLE</div><h2>Team members</h2><p>{memberCount ?? 0} members. Invite volunteers and assign Gathering Place roles.</p><div className="explore-card-footer"><span>Private directory</span><span>Open →</span></div></Link>
      <Link className="explore-card" href={`/churches/${slug}/groups`}><div className="explore-card-top">TEAM COMMUNICATION</div><h2>Rooms & private feed</h2><p>{groupCount ?? 0} Room{groupCount === 1 ? '' : 's'} for posts, photos, announcements, and department conversations.</p><div className="explore-card-footer"><span>Team only</span><span>Open →</span></div></Link>
      <Link className="explore-card" href={`/churches/${slug}/events`}><div className="explore-card-top">PLAN SERVICES</div><h2>Sessions & live calls</h2><p>Schedule services, rehearsals, team training, and protected meeting links.</p><div className="explore-card-footer"><span>Session calendar</span><span>Open →</span></div></Link>
      {teams.features.operations ? <Link className="explore-card" href={`/churches/${slug}/operations`}><div className="explore-card-top">EXECUTE SUNDAY</div><h2>Operations</h2><p>Build service plans, reuse checklists, assign responsibilities, and track completion.</p><div className="explore-card-footer"><span>Team workspace</span><span>Open →</span></div></Link> : <Link className="explore-card" href={`/churches/${slug}/settings?upgrade=operations`}><div className="explore-card-top">OPERATIONS ADD-ON</div><h2>Operations</h2><p>Add service plans, reusable checklists, assignments, and completion tracking for the whole team.</p><div className="explore-card-footer"><span>+$20/month</span><span>View plan →</span></div></Link>}
    </div>
    {(canManageOrganization(role) || (teams.features.training && canManageOrganizationTraining(role))) && <p style={{ marginTop: 24 }}>{teams.features.training && canManageOrganizationTraining(role) && <><Link className="btn btn-primary" href={`/churches/${slug}/training/manage`}>Manage training</Link>{' '}</>}{canManageOrganization(role) && <><Link className="btn btn-ghost" href={`/churches/${slug}/team`}>Manage team</Link>{' '}<Link className="btn btn-ghost" href={`/churches/${slug}/settings`}>Gathering Place settings</Link></>}</p>}
  </div>
}
