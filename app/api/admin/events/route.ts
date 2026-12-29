import { NextResponse } from 'next/server'
import { getAdmin } from '@/lib/auth/admin'
import { parseEvent } from '@/lib/validation'

export async function POST(request: Request) {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  let event
  try { event = parseEvent(await request.json()) } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid Gathering.' }, { status: 400 })
  }
  const { join_url, ...eventRecord } = event
  const { data, error } = await admin.service.from('events').insert(eventRecord).select('id').single()
  if (error) return NextResponse.json({ error: 'Could not create the Gathering. Check the details and try again.' }, { status: 400 })
  if (join_url) {
    const { error: meetingError } = await admin.service.from('event_meeting_details').insert({ event_id: data.id, join_url })
    if (meetingError) {
      await admin.service.from('events').delete().eq('id', data.id)
      return NextResponse.json({ error: 'Could not save the meeting link. Check the URL and try again.' }, { status: 400 })
    }
  }
  return NextResponse.json({ event: data }, { status: 201 })
}
