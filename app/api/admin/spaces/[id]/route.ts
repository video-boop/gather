import { parseSpace } from '@/lib/spaces'
import { NextResponse } from 'next/server'
import { getAdmin } from '@/lib/auth/admin'
import { isUuid } from '@/lib/validation'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin('moderation')
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid ID.' }, { status: 400 })
  let updates
  try { updates = parseSpace(await request.json()) }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid group.' }, { status: 400 }) }
  const supabase = admin.service
  const { data, error } = await supabase.from('spaces').update(updates).eq('id', id).select('id').maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not save the space.' }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Space not found.' }, { status: 404 })

  return NextResponse.json({ ok: true })
}
