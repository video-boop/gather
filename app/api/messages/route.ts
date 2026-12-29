import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) return Response.json({ error: 'Invalid origin.' }, { status: 403 })
  const auth = await createClient()
  const { data: { user }, error: authError } = await auth.auth.getUser()
  if (authError || !user) return Response.json({ error: 'Sign in to send a message.' }, { status: 401 })

  let input: { recipientId?: unknown; body?: unknown }
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid message.' }, { status: 400 }) }
  const recipientId = input.recipientId
  const body = typeof input.body === 'string' ? input.body.trim() : ''
  if (typeof recipientId !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(recipientId) || recipientId === user.id || !body || body.length > 2000) {
    return Response.json({ error: 'Choose a member and write a message of up to 2,000 characters.' }, { status: 400 })
  }

  const service = createServiceClient()
  const sinceDay = new Date(Date.now() - 86400000).toISOString()
  const sinceMinute = new Date(Date.now() - 60000).toISOString()
  const [{ data: memberships, error: membershipError }, { count: dayCount, error: dayError }, { count: minuteCount, error: minuteError }] = await Promise.all([
    service.from('memberships').select('user_id,status').in('user_id', [user.id, recipientId]),
    service.from('direct_messages').select('id', { count: 'exact', head: true }).eq('sender_id', user.id).gte('created_at', sinceDay),
    service.from('direct_messages').select('id', { count: 'exact', head: true }).eq('sender_id', user.id).gte('created_at', sinceMinute),
  ])
  if (membershipError || dayError || minuteError) return Response.json({ error: 'Messages are temporarily unavailable.' }, { status: 503 })
  if (memberships?.length !== 2 || memberships.some(m => m.status === 'suspended')) return Response.json({ error: 'Member unavailable.' }, { status: 404 })
  if ((dayCount ?? 0) >= 40 || (minuteCount ?? 0) >= 5) return Response.json({ error: 'Message limit reached. Try again later.' }, { status: 429 })

  const { data: message, error } = await service.from('direct_messages')
    .insert({ sender_id: user.id, recipient_id: recipientId, body }).select('id').single()
  if (error || !message) return Response.json({ error: 'Could not send your message.' }, { status: 503 })
  await service.from('notifications').insert({ user_id: recipientId, type: 'direct_message', actor_id: user.id,
    message: 'sent you a private message.', source_key: `direct-message:${message.id}` })
  return Response.json({ sent: true }, { status: 201 })
}
