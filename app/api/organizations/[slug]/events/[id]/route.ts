import { getOrganizationAccess } from '@/lib/auth/organizations'
import { isUuid, parseEvent } from '@/lib/validation'

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params
  if (!isUuid(id)) return Response.json({ error: 'Invalid Session.' }, { status: 400 })
  const access = await getOrganizationAccess(slug, ['owner', 'admin'])
  if (!access || !access.paid) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const body = await request.json().catch(() => null)
  let event
  try { event = parseEvent({ ...body, min_tier: 'free', host_id: access.user.id }) } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Invalid Session.' }, { status: 400 })
  }
  const { join_url, ...eventRecord } = event
  const { data, error } = await access.service.from('events').update(eventRecord).eq('id', id).eq('organization_id', access.organization.id).select('id').maybeSingle()
  if (error) return Response.json({ error: 'Could not update the Session.' }, { status: 400 })
  if (!data) return Response.json({ error: 'Session not found.' }, { status: 404 })
  const meeting = join_url
    ? await access.service.from('event_meeting_details').upsert({ event_id: id, join_url, updated_at: new Date().toISOString() })
    : await access.service.from('event_meeting_details').delete().eq('event_id', id)
  if (meeting.error) return Response.json({ error: 'The Session was saved, but its meeting link could not be updated.' }, { status: 400 })
  return Response.json({ ok: true })
}

export async function DELETE(_: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params
  if (!isUuid(id)) return Response.json({ error: 'Invalid Session.' }, { status: 400 })
  const access = await getOrganizationAccess(slug, ['owner', 'admin'])
  if (!access || !access.paid) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const { data, error } = await access.service.from('events').delete().eq('id', id).eq('organization_id', access.organization.id).select('id').maybeSingle()
  if (error) return Response.json({ error: 'Could not delete the Session.' }, { status: 409 })
  if (!data) return Response.json({ error: 'Session not found.' }, { status: 404 })
  return Response.json({ ok: true })
}
