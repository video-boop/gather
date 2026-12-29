# Post scheduling

Members schedule their own posts from the feed composer or `/scheduled`. The daily
batch planner accepts up to 60 plain-text posts separated by a line containing
`---`; a date preview precedes the atomic insert. Rich text and photos can be
scheduled through the single-post composer. Dates use an explicit IANA timezone;
daily batches preserve local clock time across daylight saving. Ambiguous/skipped
local times are rejected.

Queue records are author-only under RLS. They do not appear in `posts` before
publication, so feeds, search, mentions and profile counts cannot expose them.
Queued photos are readable only by their author until publication. Once published,
normal post/group access controls apply.

Supabase's installed open-source pg_cron extension runs the database job
`publish-community-posts` every minute. No Vercel cron tier, external scheduler,
API key, or new licensed dependency is required. Database hosting still has costs.
The worker is an invoker function in the private schema, executable only by the
owner (postgres), and processes at most 100 due records per transaction using row
locks. Publication and queue status updates are atomic. Membership and active
group access are checked at publication. Cancelled records never publish. Failed
items display a generic error and require a new future time to retry.

The worker briefly sets the transaction-local author claim to preserve the
existing mention notification trigger and permission checks, then restores it.
No member or service-role client can call the worker. pg_cron executes as postgres.
For another installation, apply the migrations and provision pg_cron; all names
and UI copy are brand-neutral. This is not shared-database tenant isolation.

Operational check: inspect `cron.job` and `cron.job_run_details` for job
`publish-community-posts`. Inspect `scheduled_posts.last_error` for failed items.
The queue refresh button fetches current statuses; it is not a realtime feed.

Verification: rollback database checks covered private queue reads, denied
cross-author edits and worker execution, no early notifications, due publication,
mention delivery at publication, duplicate prevention, cancellation, future
exclusion, and suspended-author rejection. Unit tests cover timezone conversion,
invalid dates, DST gaps/overlaps and 30-day daily batches across DST.
