# Contributing to Gather

Thanks for your interest in Gather. Outside contributions are welcome, and every change is reviewed by a maintainer before it lands.

## Ground rules

- All changes go through a pull request. Nobody pushes directly to `main`, including maintainers.
- Every pull request needs at least one approving review from a maintainer before it can be merged.
- Force-pushes and branch deletion on `main` are disabled.
- Keep pull requests focused. One feature or fix per PR.

## How to contribute

1. Open an issue first for anything larger than a small fix, so the approach can be agreed before you build it.
2. Fork the repository and create a branch from `main` (`feature/...`, `fix/...`, `docs/...`).
3. Install and run the checks locally:
   ```bash
   npm ci
   npm test
   npm run typecheck
   npm run lint
   npm run build
   ```
4. Add or update tests for behavior you change. Database changes go in a new file under `supabase/migrations/` and must keep row-level security enabled.
5. Never commit secrets, `.env` files, real member data, database exports or backups.
6. Open a pull request against `main` and describe what changed, why, and how you tested it.
7. A maintainer reviews it. Address review comments by pushing more commits to your branch.
8. A maintainer merges once the review is approved and CI passes.

## Security issues

Do not open a public issue for a vulnerability. See [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions are licensed under the Apache License, Version 2.0, as described in section 5 of the license.
