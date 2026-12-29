# Contributing to Gather

Thanks for your interest in Gather. Outside contributions are welcome, and every change is reviewed by a maintainer before it lands.

## Ground rules

- All changes go through a pull request. Nobody pushes directly to `main`, including maintainers.
- Every pull request needs at least one approving review from a maintainer before it can be merged.
- Force-pushes and branch deletion on `main` are disabled.
- Keep pull requests focused. One feature or fix per PR.

## Development setup

1. Fork the repository and clone your fork.
2. Install Node.js 22 or newer, then run `npm ci`.
3. Copy `.env.example` to `.env.local` and add the URL and keys of a Supabase project you control. Never use production credentials.
4. Set up the database as described in the README quickstart and [database/README.md](database/README.md). The baseline schema is not yet included in this repository; see the open issue about adding it.
5. Start the app with `npm run dev` and open http://localhost:3000.
6. Before opening a pull request, run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`.

## Finding something to work on

Look for issues labeled `good first issue` or `help wanted`. Comment on an issue to say you are working on it, so two people don't duplicate work.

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

## Contributor License Agreement

Before your pull request can be merged, you must sign the [Contributor License Agreement](CLA.md) (draft, pending legal review). The CLA lets Maitland Enterprises LLC use, sublicense and relicense contributions, including in commercial hosted offerings, while you keep ownership of your work.

When you open a pull request, the CLA Assistant bot checks whether you have signed. If you have not, it comments on the pull request and the CLA check fails. To sign, reply on the pull request with this comment:

```
I have read the CLA Document and I hereby sign the CLA
```

You only need to sign once. Signatures are recorded in `signatures/cla.json` on the `cla-signatures` branch. If you contribute on behalf of an employer, see [CLA_CORPORATE.md](CLA_CORPORATE.md).

### Maintaining the CLA check

GitHub blocks the `pull_request_target` event on public repositories unless a repository
Actions policy allows it. Gather has an active policy, **Allow pull_request_target only for
CLA Assistant**, scoped to `.github/workflows/cla.yml` and to the `pull_request_target` and
`issue_comment` events. If you fork Gather or recreate the repository, create the same policy
under **Settings → Actions → Policies**; otherwise the CLA workflow fails at startup.

The CLA workflow runs the version of the workflow on `main` and does not check out pull request
code. Its action is pinned to the commit for v2.6.1. Authors listed in `allowlist` do not need
to sign. To rerun the check, a maintainer can comment `recheck` on the pull request.

## License

Contributions are accepted under the terms of the Contributor License Agreement. The project is distributed under the Apache License, Version 2.0.
