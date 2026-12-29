import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { parseEventSubmission } from '@/lib/validation'

export async function POST(request: Request) {
  const auth = await createClient()
  const { data: { user }, error: authError } = await auth.auth.getUser()
  if (authError || !user) return Response.json({ error: 'Sign in to submit a Gathering.' }, { status: 401 })

  let submission
  try { submission = parseEventSubmission(await request.json()) } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Invalid Gathering.' }, { status: 400 })
  }
  if (new Date(submission.scheduled_at).getTime() <= Date.now()) return Response.json({ error: 'Submit a Gathering with a future start time.' }, { status: 400 })

  const service = createServiceClient()
  const [{ data: membership, error: membershipError }, { count, error: countError }] = await Promise.all([
    service.from('memberships').select('status').eq('user_id', user.id).maybeSingle(),
    service.from('event_submissions').select('id', { count: 'exact', head: true }).eq('submitted_by', user.id).gte('created_at', new Date(Date.now() - 86400000).toISOString()),
  ])
  if (membershipError || countError) return Response.json({ error: 'Gathering submissions are temporarily unavailable.' }, { status: 503 })
  if (!membership || !['active', 'trialing'].includes(membership.status)) return Response.json({ error: 'Your membership cannot submit Gatherings.' }, { status: 403 })
  if ((count ?? 0) >= 5) return Response.json({ error: 'You have reached the daily submission limit.' }, { status: 429 })

  const { data, error } = await service.from('event_submissions').insert({ ...submission, submitted_by: user.id }).select('id').single()
  if (error?.code === '23505') return Response.json({ error: 'This Gathering is already awaiting review.' }, { status: 409 })
  if (error || !data) return Response.json({ error: 'Could not submit this Gathering. Check the details and try again.' }, { status: 400 })
  return Response.json({ submission: data }, { status: 201 })
}
