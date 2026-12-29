# Gather

Gather is an open-source membership and community platform: member profiles, groups, feeds, posts with images, direct messages, events, courses, and private team workspaces ("Gathering Places") with training and operations tools.

Built with Next.js, Supabase (Postgres, Auth, Storage) and Stripe. Community name, tagline, logo and contact details are configurable in the admin settings.

## Status

Pre-1.0. Expect rough edges. See the [good first issues](https://github.com/video-boop/gather/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) to get involved.

## Quickstart

You need Node.js 22 or newer, npm, and a Supabase project (a free hosted project is fine).

```bash
git clone https://github.com/video-boop/gather.git
cd gather
npm ci
cp .env.example .env.local
```

### 1. Create a Supabase project

1. Create a project at https://supabase.com (or run one locally with the Supabase CLI and Docker: `npx supabase start`).
2. In **Project Settings → API**, copy the project URL, the anon key and the service-role key into `.env.local`.
3. Set `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.

### 2. Set up the database

The schema lives in `supabase/migrations/`. The first file, `20260918000000_baseline_schema.sql`, creates the original community tables (`profiles`, `memberships`, `spaces`, `posts`, `comments`, `reactions`, `events`, `event_registrations` and `notifications`) plus the signup trigger and image buckets. Apply every migration in filename order to a new project.

**Local Supabase (Supabase CLI and Docker):**

```bash
npx supabase start
npx supabase db reset   # applies every migration in order, then supabase/seed.sql
```

`supabase start` prints the local API URL and keys; put them in `.env.local`.

**Hosted Supabase project:**

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
psql "<your-database-connection-string>" -f supabase/seed.sql   # optional demo data
```

`supabase/seed.sql` contains fake demo data only (fictional members on the reserved `example.invalid` domain, a few groups, posts and events). Never load it into production.

See [database/README.md](database/README.md) for the security checks.

### 3. Run locally

```bash
npm run dev
```

Open http://localhost:3000.

Stripe is only needed for paid membership checkout. Leave the Stripe values empty if you are working on other features.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Documentation

- [Database migrations and security checks](database/README.md)
- [Disaster recovery](docs/DISASTER_RECOVERY.md)
- [Platform direction](docs/PLATFORM_REQUIREMENTS.md)
- [Post scheduling](docs/POST_SCHEDULING.md)
- [Editor dependency notices](docs/EDITOR_LICENSES.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). All changes go through pull requests with maintainer review. Contributors sign the [Contributor License Agreement](CLA.md) once, on their first pull request.

## Security

See [SECURITY.md](SECURITY.md).

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
