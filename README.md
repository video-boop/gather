# Gather

Gather is an open-source membership and community platform: member profiles, groups, feeds, posts with images, direct messages, events, courses, and private team workspaces ("Gathering Places") with training and operations tools.

Built with Next.js, Supabase (Postgres, Auth, Storage) and Stripe. Community name, tagline, logo and contact details are configurable in the admin settings.

## Status

Pre-1.0.

## Getting started

1. Copy `.env.example` to `.env.local` and fill in your Supabase and Stripe values.
2. Apply the SQL files in `supabase/migrations/` in filename order. See [database/README.md](database/README.md).
3. Run `npm ci && npm run dev` and open http://localhost:3000.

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
