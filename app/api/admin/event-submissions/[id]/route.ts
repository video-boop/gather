import { getAdmin } from '@/lib/auth/admin'
import { isRecord, isUuid } from '@/lib/validation'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin()
  if (!admin) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  if (!isUuid(id)) return Response.json({ error: 'Invalid submission.' }, { status: 400 })

  let body: unknown
  try { body = await request.json() } catch { return Response.json({ error: 'Invalid request.' }, { status: 400 }) }
  if (!isRecord(body) || (body.decision !== 'approved' && body.decision !== 'rejected')) return Response.json({ error: 'Choose approve or reject.' }, { status: 400 })
  const note = typeof body.note === 'string' ? body.note.trim() : ''
  if (note.length > 2000) return Response.json({ error: 'Review notes must be 2,000 characters or fewer.' }, { status: 400 })

  const { data, error } = await admin.service.rpc('review_event_submission', { target_submission: id, reviewer: admin.user.id, decision: body.decision, note: note || null })
  if (error) return Response.json({ error: 'This submission could not be reviewed. It may have already been handled.' }, { status: 409 })
  return Response.json({ result: Array.isArray(data) ? data[0] : data })
}
