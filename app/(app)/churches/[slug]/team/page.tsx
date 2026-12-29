import Link from 'next/link'
import InviteLinkCreator from '@/components/organizations/InviteLinkCreator'
import { requireOrganizationAccess } from '@/lib/auth/organizations'
import { canManageOrganization } from '@/lib/organizations'
import { removeOrganizationMember, revokeOrganizationInvitation, updateOrganizationMemberRole } from './actions'

export default async function OrganizationTeam({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  const { slug } = await params
  const access = await requireOrganizationAccess(slug)
  const invitationsPromise = canManageOrganization(access.role)
    ? access.service.from('organization_invitations').select('id,invitee_name,invitee_email,role,expires_at,accepted_at,revoked_at,created_at').eq('organization_id', access.organization.id).order('created_at', { ascending: false }).limit(25)
    : Promise.resolve({ data: [] })
  const { data: members, error } = await access.service.from('organization_members').select('user_id,role,joined_at').eq('organization_id', access.organization.id).order('joined_at')
  if (error) throw new Error('Could not load this Gathering Place team.')
  const userIds = (members ?? []).map(member => member.user_id)
  const [{ data: profiles }, { data: invitations }] = await Promise.all([
    userIds.length ? access.service.from('profiles').select('id,first_name,last_name,avatar_url').in('id', userIds) : Promise.resolve({ data: [] }),
    invitationsPromise,
  ])
  const status = await searchParams
  const messages: Record<string, string> = { invalid: 'Choose a valid member and role.', forbidden: 'Only an owner can assign another owner.', owner: 'The Gathering Place must keep at least one owner, and owners cannot demote themselves.', save: 'Could not update this member.', revoke: 'Could not revoke this invitation.', remove: 'This member cannot be removed.' }
  return <div className="explore-page"><Link className="explore-text-link" href={`/churches/${slug}`}>← {access.organization.name}</Link><header className="explore-hero"><p className="explore-eyebrow">PRIVATE TEAM DIRECTORY</p><h1>{access.organization.name}</h1><p>Manage who can enter this Gathering Place and who can create team training.</p></header>
    {status.saved && <p role="status">{status.saved === 'revoked' ? 'Invitation revoked.' : status.saved === 'removed' ? 'Team member removed.' : 'Member role updated.'}</p>}{status.error && <p role="alert" className="form-error">{messages[status.error] ?? messages.save}</p>}
    {canManageOrganization(access.role) && <InviteLinkCreator slug={slug} sponsoredMemberCount={(members ?? []).filter(member => member.user_id !== access.organization.billing_owner_id).length} sponsoredMemberLimit={access.teams.sponsoredMemberLimit} />}
    {canManageOrganization(access.role) && <section className="course-admin-section"><h2>Invitation activity</h2><div style={{ display: 'grid', gap: 12, marginTop: 16 }}>{invitations?.length ? invitations.map(invitation => {
      const state = invitation.accepted_at ? 'Accepted' : invitation.revoked_at ? 'Revoked' : new Date(invitation.expires_at) <= new Date() ? 'Expired' : 'Pending'
      return <div className="card" key={invitation.id} style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><div style={{ flex: 1 }}><strong>{invitation.invitee_name || invitation.invitee_email || 'Private invitation'}</strong><p style={{ color: 'var(--grey)', fontSize: 12 }}>{invitation.invitee_email || 'Legacy invitation'} · {invitation.role} · {state}</p></div>{state === 'Pending' && <form action={revokeOrganizationInvitation}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="invitation_id" value={invitation.id} /><button className="btn btn-ghost btn-sm">Revoke</button></form>}</div>
    }) : <p>No invitations created yet.</p>}</div></section>}
    <section className="course-admin-section"><h2>Team members</h2><div style={{ display: 'grid', gap: 12, marginTop: 16 }}>{members?.map(member => {
      const profile = profiles?.find(item => item.id === member.user_id)
      const name = `${profile?.first_name ?? ''} ${profile?.last_name ?? ''}`.trim() || 'Member'
      const initials = name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase()
      const canRemove = canManageOrganization(access.role) && member.user_id !== access.user.id && member.role !== 'owner'
      return <div className="card" key={member.user_id} style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><div className="avatar md" role="img" aria-label={name} style={profile?.avatar_url ? { backgroundImage: `url(${profile.avatar_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>{profile?.avatar_url ? '' : initials}</div><div style={{ flex: 1 }}><strong>{name}</strong><p style={{ color: 'var(--grey)', fontSize: 12 }}>Joined {new Date(member.joined_at).toLocaleDateString()}</p></div>{canManageOrganization(access.role) ? <><form action={updateOrganizationMemberRole} style={{ display: 'flex', gap: 8 }}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="user_id" value={member.user_id} /><select name="role" defaultValue={member.role} disabled={member.user_id === access.user.id && member.role === 'owner'}><option value="member">Member</option><option value="trainer">Trainer</option><option value="admin">Administrator</option>{access.role === 'owner' && <option value="owner">Owner</option>}</select><button className="btn btn-ghost btn-sm" disabled={member.user_id === access.user.id && member.role === 'owner'}>Save role</button></form>{canRemove && <form action={removeOrganizationMember}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="user_id" value={member.user_id} /><button className="btn btn-ghost btn-sm">Remove</button></form>}</> : <span className="tier-chip">{member.role}</span>}</div>
    })}</div></section>
  </div>
}
