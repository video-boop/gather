import { NextResponse } from 'next/server'
import { getAdmin } from '@/lib/auth/admin'
import { isUuid, parseEvent } from '@/lib/validation'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid Gathering.' }, { status: 400 })
  let event
  try { event = parseEvent(await request.json()) } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid Gathering.' }, { status: 400 })
  }
  const { join_url, ...eventRecord } = event
  const { data, error } = await admin.service.from('events').update(eventRecord).eq('id', id).select('id').maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not save the Gathering.' }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Gathering not found.' }, { status: 404 })
  const meetingResult = join_url
    ? await admin.service.from('event_meeting_details').upsert({ event_id: id, join_url, updated_at: new Date().toISOString() })
    : await admin.service.from('event_meeting_details').delete().eq('event_id', id)
  if (meetingResult.error) return NextResponse.json({ error: 'The Gathering was saved, but the meeting link could not be updated. Refresh and try again.' }, { status: 400 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid Gathering.' }, { status: 400 })
  const { data, error } = await admin.service.from('events').delete().eq('id', id).select('id').maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not delete this Gathering. It may have existing registrations.' }, { status: 409 })
  if (!data) return NextResponse.json({ error: 'Gathering not found.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
