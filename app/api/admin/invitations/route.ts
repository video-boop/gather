import { invitationError } from '@/lib/invitations'
import { getAdmin } from '@/lib/auth/admin'
export async function POST(request: Request) {
  const admin = await getAdmin()
  if (!admin) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const body = await request.json().catch(() => null)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: 'Enter a valid email address.' }, { status: 400 })
  const origin = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const { error } = await admin.service.auth.admin.inviteUserByEmail(email, { redirectTo: `${origin}/accept-invite` })
  if (error) { const result = invitationError(error.code); return Response.json(result, { status: result.status }) }
  return Response.json({ ok: true })
}
