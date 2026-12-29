import { createHash } from 'node:crypto'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { acceptOrganizationInvitation } from './actions'

export default async function ChurchInvitation({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) redirect('/?error=invite')
  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect(`/?next=${encodeURIComponent(`/church-invite/${token}`)}`)
  const hash = createHash('sha256').update(token).digest('hex')
  const service = createServiceClient()
  const { data: invitation } = await service.from('organization_invitations').select('role,invitee_name,invitee_email,expires_at,accepted_at,revoked_at,organizations(name)').eq('token_hash', hash).maybeSingle()
  const unavailable = !invitation || invitation.accepted_at || invitation.revoked_at || new Date(invitation.expires_at) <= new Date()
  const status = await searchParams
  const organizationName = invitation ? Array.isArray(invitation.organizations) ? invitation.organizations[0]?.name : (invitation.organizations as { name?: string } | null)?.name : null
  const errors: Record<string, string> = { email: `This invitation is for ${invitation?.invitee_email}. Sign in with that email address to accept it.`, full: 'This Gathering Place has reached its member limit.', unavailable: 'This invitation could not be accepted.' }
  return <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}><section className="card" style={{ width: 'min(520px, 100%)', padding: 28 }}><p className="explore-eyebrow">GATHERING PLACE INVITATION</p><h1 style={{ marginBottom: 12 }}>{unavailable ? 'Invitation unavailable' : `Join ${organizationName ?? 'this Gathering Place'}`}</h1>{unavailable ? <p>This invitation has expired or has already been accepted. Ask the Gathering Place administrator for a new link.</p> : <><p>{invitation.invitee_name ? `${invitation.invitee_name}, you` : 'You'} will join as <strong>{invitation.role}</strong>. Content and training remain private to this Gathering Place.</p>{invitation.invitee_email && <p style={{ color: 'var(--grey)', marginTop: 8 }}>Invitation for {invitation.invitee_email}</p>}{status.error && <p role="alert" className="form-error">{errors[status.error] ?? errors.unavailable}</p>}<form action={acceptOrganizationInvitation} style={{ marginTop: 20 }}><input type="hidden" name="token" value={token} /><button className="btn btn-primary">Accept invitation</button></form></>}</section></main>
}
