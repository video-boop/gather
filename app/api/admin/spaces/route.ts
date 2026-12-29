import { getAdmin } from '@/lib/auth/admin'
import { parseSpace } from '@/lib/spaces'
export async function POST(request: Request) {
  const admin = await getAdmin('moderation')
  if (!admin) return Response.json({ error: 'Forbidden' }, { status: 403 })
  let values
  try { values = parseSpace(await request.json(), true) }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Invalid group.' }, { status: 400 }) }
  const { data, error } = await admin.service.from('spaces').insert(values).select('id').single()
  if (error) return Response.json({ error: error.code === '23505' ? 'That group URL is already in use. Choose another.' : 'Could not create the group.' }, { status: error.code === '23505' ? 409 : 400 })
  return Response.json({ ok: true, id: data.id }, { status: 201 })
}
