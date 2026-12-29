# Platform direction

Gather is designed to be branded by each community that runs it.
New shared components must use neutral names and configurable branding. Prefer MIT,
BSD, or Apache-2.0 dependencies; no required proprietary add-ons or vendor cloud for
core features. Retain third-party notices. Hosted infrastructure still has costs.

Separate branded installations remain a future delivery option. Private church
workspaces now provide an initial shared-database tenant boundary for members,
groups, posts, training and events. Tenant expansion must keep explicit isolation
across storage, notifications, integrations and billing before the product is sold
as a general-purpose white-label platform.

Priorities: rich posts and photos; reusable lesson editing; mentions; group/thread
following; in-app notifications and email preferences; search; moderation tools.
AI agent work is paused. Novu is not being adopted at this time.

## Product language

The platform is **Gather**. Keep technical routes, table names and shared
components neutral so other communities can use their own branding.

- A **Gathering Place** is a private church or organization workspace.
- A **Room** is a private group inside a Gathering Place.
- A **Session** is a private scheduled meeting, rehearsal, service or training call.
- A **Gathering** is a public scheduled community event.
- A **Cohort** remains a regional or program-based public group.

Use these terms in member and administrator interfaces without renaming stable
database tables or URLs solely for presentation.

## Feature releases

The home feed, account settings and notification inbox form the stable community
core. Administrators can release or hide optional modules from Community Settings:
groups, Gatherings, courses, the member directory, Gathering Places and scheduled posts.
Disabled modules are removed from member navigation and direct member routes, while
staff retain preview access for review before release. These controls manage rollout
visibility; authorization, paid entitlements and tenant isolation remain enforced
separately.

## Gathering Place subscriptions

A Gathering Place subscription belongs to the organization and is paid by its owner.
Starter includes the owner plus 10 sponsored members whose personal accounts may
remain free. Training and Operations are organization-wide add-ons; a member's public
Community, Training or Mentorship subscription remains independent.

Pilot plans are Starter ($19/month), Starter + Training ($39/month), Starter +
Operations ($39/month), and Complete ($59/month). Administrators can change the plan,
status and sponsored-seat limit. Stripe self-service remains a launch task until
product IDs, annual pricing, upgrade behavior and grandfathering rules are finalized.
