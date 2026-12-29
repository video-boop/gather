# Security Policy

## Supported versions

Gather is pre-1.0. Only the latest commit on `main` receives security fixes.

## Reporting a vulnerability

Please do not report security issues in public issues, pull requests or discussions.

Use GitHub private vulnerability reporting instead: open the repository's **Security** tab and choose **Report a vulnerability** (Security advisories > Report a vulnerability).

Include:
- a description of the issue and its impact
- steps to reproduce, or a proof of concept
- the commit or version affected

The maintainers will acknowledge the report, keep you updated on the fix, and coordinate disclosure with you.

## For operators

- Keep `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `SUPABASE_DB_PASSWORD` server-side only. Never prefix them with `NEXT_PUBLIC_`.
- Enable row-level security on every table and run the SQL checks in `database/` after schema changes.
- Turn on multi-factor authentication for administrator accounts.
