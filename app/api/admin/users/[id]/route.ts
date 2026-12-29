import { isStaffRole } from '@/lib/auth/permissions'
import { NextResponse } from 'next/server'
import { getAdmin } from '@/lib/auth/admin'
import { isUuid, isRecord, isTier } from '@/lib/validation'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid ID.' }, { status: 400 })
  const body: unknown = await request.json().catch(() => null)
  if (!isRecord(body)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  if ('staff_role' in body || 'is_admin' in body) {
    const role = 'staff_role' in body ? body.staff_role : body.is_admin === true ? 'admin' : body.is_admin === false ? 'member' : null
    if (!isStaffRole(role) || Object.keys(body).length !== 1) return NextResponse.json({ error: 'Send one valid permission change.' }, { status: 400 })
    if (id === admin.user.id) return NextResponse.json({ error: 'You cannot change your own staff access.' }, { status: 400 })
    const { data: member, error } = await admin.service.from('memberships').select('status').eq('user_id', id).single()
    if (error || !member) return NextResponse.json({ error: 'Member not found.' }, { status: 404 })
    if (role !== 'member' && member.status === 'suspended') return NextResponse.json({ error: 'Restore this member before granting staff access.' }, { status: 409 })
    const { error: updateError } = await admin.service.rpc('set_member_staff_role', { target_user: id, requested_role: role, actor_user: admin.user.id })
    if (updateError) return NextResponse.json({ error: 'Could not change permissions. Refresh and try again.' }, { status: 409 })
    return NextResponse.json({ ok: true })
  }
  const supabase = admin.service

  if (('tier' in body && !isTier(body.tier)) || ('suspended' in body && typeof body.suspended !== 'boolean')) {
    return NextResponse.json({ error: 'Invalid membership details.' }, { status: 400 })
  }
  const { data: existing, error: readError } = await supabase.from('memberships').select('tier, status, stripe_subscription_id').eq('user_id', id).single()
  if (readError || !existing) return NextResponse.json({ error: 'Membership not found.' }, { status: 404 })
  // A manual tier override must not silently diverge from an active Stripe subscription.
  if ('tier' in body && existing.stripe_subscription_id) return NextResponse.json({ error: 'Manage this subscription in Stripe before changing its tier.' }, { status: 409 })
  if (body.suspended === true) {
    const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', id).single()
    if (profile?.is_admin) return NextResponse.json({ error: 'An administrator cannot be suspended here.' }, { status: 400 })
  }
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if ('tier' in body) updates.tier = body.tier
  if ('suspended' in body) updates.status = body.suspended ? 'suspended' : 'active'
  if (!('tier' in body) && !('suspended' in body)) return NextResponse.json({ error: 'No changes provided.' }, { status: 400 })
  const { error } = await supabase.from('memberships').update(updates).eq('user_id', id)
  if (error) return NextResponse.json({ error: 'Could not update the membership.' }, { status: 400 })
  return NextResponse.json({ ok: true })
}
