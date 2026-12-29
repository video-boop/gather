import { createHash, randomBytes } from 'node:crypto'
import { getOrganizationAccess } from '@/lib/auth/organizations'
import { invitationEmail, invitationName } from '@/lib/organizations'

const INVITE_ROLES = ['admin', 'trainer', 'member'] as const

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const access = await getOrganizationAccess(slug, ['owner', 'admin'])
  if (!access || !access.teams.enabled) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const body = await request.json().catch(() => null)
  const role = typeof body?.role === 'string' ? body.role : 'member'
  if (!INVITE_ROLES.includes(role as typeof INVITE_ROLES[number])) return Response.json({ error: 'Choose a valid team role.' }, { status: 400 })
  const name = invitationName(body?.name)
  const email = invitationEmail(body?.email)
  if (name === undefined || email === undefined) return Response.json({ error: 'Enter a valid name and email address.' }, { status: 400 })
  const now = new Date().toISOString()
  const [{ count: memberCount, error: memberError }, { count: pendingCount, error: pendingError }] = await Promise.all([
    access.service.from('organization_members').select('user_id', { count: 'exact', head: true }).eq('organization_id', access.organization.id).neq('user_id', access.organization.billing_owner_id),
    access.service.from('organization_invitations').select('id', { count: 'exact', head: true })
      .eq('organization_id', access.organization.id).is('accepted_at', null).is('revoked_at', null).gt('expires_at', now),
  ])
  if (memberError || pendingError || memberCount === null || pendingCount === null) {
    return Response.json({ error: 'Could not check available seats. Please try again.' }, { status: 503 })
  }
  if ((memberCount ?? 0) + (pendingCount ?? 0) >= access.teams.sponsoredMemberLimit) {
    return Response.json({ error: `This Gathering Place includes ${access.teams.sponsoredMemberLimit} sponsored members plus its owner.` }, { status: 409 })
  }
  const token = randomBytes(32).toString('base64url')
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString()
  const { error } = await access.service.from('organization_invitations').insert({
    organization_id: access.organization.id,
    token_hash: tokenHash,
    role,
    invitee_name: name,
    invitee_email: email,
    created_by: access.user.id,
    expires_at: expiresAt,
  })
  if (error) return Response.json({ error: 'Could not create an invitation.' }, { status: 400 })
  const origin = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  return Response.json({ url: `${origin}/church-invite/${token}`, expires_at: expiresAt, name, email, role })
}
