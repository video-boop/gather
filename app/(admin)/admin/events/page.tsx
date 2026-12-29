import { requireAdmin } from '@/lib/auth/admin'
import EventsManager from './EventsManager'
import EventSubmissionQueue from './EventSubmissionQueue'

export default async function AdminEventsPage() {
  const { user, service: supabase } = await requireAdmin()
  const [{ data: events, error: eventsError }, { data: profiles, error: profilesError }, { data: meetingDetails, error: meetingError }, { data: submissions, error: submissionsError }] = await Promise.all([
    supabase
      .from('events')
      .select('*, event_registrations(count)')
      .is('organization_id', null)
      .order('scheduled_at', { ascending: false }),
    supabase
      .from('profiles')
      .select('id, first_name, last_name')
      .order('first_name'),
    supabase.from('event_meeting_details').select('event_id, join_url'),
    supabase.from('event_submissions').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
  ])

  if (eventsError || profilesError || meetingError || submissionsError) throw new Error('Could not load Gathering management.')
  const enriched = (events ?? []).map(event => ({ ...event, join_url: meetingDetails?.find(detail => detail.event_id === event.id)?.join_url ?? null, profiles: profiles?.find(p => p.id === event.host_id) ?? null }))
  const submissionQueue = (submissions ?? []).map(submission => ({ ...submission, submitter: profiles?.find(profile => profile.id === submission.submitted_by) ?? null }))

  return (
    <div style={{ padding: '32px 28px 60px' }}>
      <div className="feed-header">
        <h1 className="feed-title">Gathering <span>Management</span></h1>
      </div>
      <EventSubmissionQueue submissions={submissionQueue} />
      <EventsManager events={enriched} profiles={profiles ?? []} currentUserId={user!.id} />
    </div>
  )
}
