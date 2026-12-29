import Link from 'next/link'
import { requireOrganizationAccess } from '@/lib/auth/organizations'
import { canManageOrganization } from '@/lib/organizations'
import { createOrganizationGroup } from './actions'

export default async function OrganizationGroups({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> }) {
  const { slug } = await params
  const access = await requireOrganizationAccess(slug)
  const { data: groups, error } = await access.service.from('spaces').select('id,name,slug,description').eq('organization_id', access.organization.id).eq('is_active', true).order('sort_order').order('name')
  if (error) throw new Error('Could not load the Rooms.')
  const status = await searchParams
  const errors: Record<string, string> = { invalid: 'Enter a valid Room name and short URL.', taken: 'That Room URL is already in use.', save: 'Could not create the Room.' }
  return <div className="explore-page"><Link className="explore-text-link" href={`/churches/${slug}`}>← {access.organization.name}</Link><header className="explore-hero"><p className="explore-eyebrow">PRIVATE ROOMS</p><h1>Rooms & private feeds</h1><p>Posts, photos, announcements, and conversations visible only inside this Gathering Place.</p></header>
    {status.error && <p role="alert" className="form-error">{errors[status.error] ?? errors.save}</p>}
    <div className="explore-grid">{groups?.map(group => <Link className="explore-card" href={`/churches/${slug}/groups/${group.slug}`} key={group.id}><div className="explore-card-top">PRIVATE ROOM</div><h2>{group.name}</h2><p>{group.description || 'A private conversation for this team.'}</p><div className="explore-card-footer"><span>Gathering Place members only</span><span>Open Room →</span></div></Link>)}</div>
    {canManageOrganization(access.role) && <section className="course-admin-section" style={{ marginTop: 28 }}><h2>Create a Room</h2><form action={createOrganizationGroup} className="course-admin-form"><input type="hidden" name="organization_slug" value={slug} /><label>Room name<input name="name" required minLength={2} maxLength={120} placeholder="Audio Team" /></label><label>Room URL<input name="slug" required maxLength={40} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="audio-team" /></label><label>Description<textarea name="description" maxLength={10000} placeholder="Updates and training for the audio crew." /></label><button className="btn btn-primary">Create Room</button></form></section>}
  </div>
}
