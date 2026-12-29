import { getAdmin } from '@/lib/auth/admin'
import { isRecord, isUuid } from '@/lib/validation'

const actions = ['reviewing', 'resolve', 'dismiss', 'remove'] as const

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin('moderation')
  if (!admin) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  if (!isUuid(id)) return Response.json({ error: 'Invalid report.' }, { status: 400 })

  let body: unknown
  try { body = await request.json() } catch { return Response.json({ error: 'Invalid request.' }, { status: 400 }) }
  if (!isRecord(body) || typeof body.action !== 'string' || !actions.includes(body.action as typeof actions[number])) return Response.json({ error: 'Invalid moderation action.' }, { status: 400 })
  const note = typeof body.note === 'string' ? body.note.trim() : ''
  if (note.length > 2000) return Response.json({ error: 'Notes must be 2,000 characters or fewer.' }, { status: 400 })

  const { data, error } = await admin.service.rpc('moderate_content_report', {
    target_report: id,
    actor_user: admin.user.id,
    requested_action: body.action,
    note: note || null,
  })
  if (error) return Response.json({ error: 'Could not update this report. Refresh and try again.' }, { status: 400 })
  const result = Array.isArray(data) ? data[0] : data
  return Response.json({ ok: true, status: result?.report_status ?? (body.action === 'dismiss' ? 'dismissed' : body.action === 'reviewing' ? 'reviewing' : 'resolved') })
}
