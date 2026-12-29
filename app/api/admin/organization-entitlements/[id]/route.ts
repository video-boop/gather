import { getAdmin } from '@/lib/auth/admin'
import { isGatheringPlacePlanKey, isGatheringPlaceStatus } from '@/lib/organizations'
import { isRecord, isUuid } from '@/lib/validation'
import { revalidatePath } from 'next/cache'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin()
  if (!admin) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  if (!isUuid(id)) return Response.json({ error: 'Invalid Gathering Place.' }, { status: 400 })
  const body: unknown = await request.json().catch(() => null)
  if (!isRecord(body) || !isGatheringPlacePlanKey(body.plan_key) || !isGatheringPlaceStatus(body.status)) {
    return Response.json({ error: 'Choose a valid plan and status.' }, { status: 400 })
  }
  const sponsoredMemberLimit = Number(body.sponsored_member_limit)
  if (!Number.isSafeInteger(sponsoredMemberLimit) || sponsoredMemberLimit < 1 || sponsoredMemberLimit > 10000) {
    return Response.json({ error: 'Sponsored seats must be between 1 and 10,000.' }, { status: 400 })
  }
  const { data, error } = await admin.service.from('organization_entitlements').upsert({
    organization_id: id,
    plan_key: body.plan_key,
    status: body.status,
    source: 'manual',
    sponsored_member_limit: sponsoredMemberLimit,
    current_period_end: null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'organization_id' }).select('organization_id').maybeSingle()
  if (error || !data) return Response.json({ error: 'Could not update the Gathering Place plan.' }, { status: 400 })
  revalidatePath('/admin/memberships')
  revalidatePath('/churches', 'layout')
  return Response.json({ ok: true })
}
