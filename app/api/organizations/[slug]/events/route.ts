import { getOrganizationAccess } from '@/lib/auth/organizations'
import { parseEvent } from '@/lib/validation'

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const access = await getOrganizationAccess(slug, ['owner', 'admin'])
  if (!access || !access.paid) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const body = await request.json().catch(() => null)
  let event
  try { event = parseEvent({ ...body, min_tier: 'free', host_id: access.user.id }) } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Invalid Session.' }, { status: 400 })
  }
  const { join_url, ...eventRecord } = event
  const { data, error } = await access.service.from('events').insert({ ...eventRecord, organization_id: access.organization.id }).select('id').single()
  if (error || !data) return Response.json({ error: 'Could not create the Session.' }, { status: 400 })
  if (join_url) {
    const { error: meetingError } = await access.service.from('event_meeting_details').insert({ event_id: data.id, join_url })
    if (meetingError) {
      await access.service.from('events').delete().eq('id', data.id)
      return Response.json({ error: 'Could not save the meeting link.' }, { status: 400 })
    }
  }
  return Response.json({ event: data }, { status: 201 })
}
