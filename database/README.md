# Database migrations and security checks

Gather's database schema lives in `supabase/migrations/`. The first file,
`20260918000000_baseline_schema.sql`, creates the original community tables that the later
incremental migrations build on. Apply the files in filename order to your Supabase project, for example with the Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

The SQL files in this folder are regression checks for row-level security and access
rules. Run each one inside a transaction and roll it back afterwards:

1. Start a transaction and set a short local lock timeout.
2. Execute the migration SQL if it is not applied yet, then the matching test file on
   the same connection.
3. Confirm the success result and **ROLLBACK**. Never commit the test fixtures.

| Test file | Covers |
| --- | --- |
| `security-tests.sql` | Membership tiers, suspension, posts, comments, reactions, events, storage paths |
| `course-security-tests.sql` | Course and lesson visibility, progress writes |
| `staff-security-tests.sql` | Moderator and course-manager roles, invitations |
| `group-security-tests.sql` | Group categories, inactive and paid groups |
| `settings-security-tests.sql` | Community settings permissions |

The tier hierarchy is free < community < training < mentorship. A cancelled or past-due
member keeps free access; suspension blocks community access. Private external video
URLs must be protected by the video provider, because database gating cannot revoke a
URL someone already copied.

## Application checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Launch configuration

- Set `NEXT_PUBLIC_SITE_URL` to your public domain and align the Supabase site and
  redirect URLs and the Stripe return URLs with it.
- Configure the Stripe price IDs, secret key, webhook signing secret, subscribed webhook
  events and customer portal, then run Stripe test-mode scenarios.
- Enable Supabase leaked-password protection where your plan supports it.
- Check confirmation and recovery emails with your email templates and redirect allowlist.
