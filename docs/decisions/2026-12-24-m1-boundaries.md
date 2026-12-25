# M0/M1 implementation decisions — 24 December 2026

Status: accepted for the M1 household pilot. Product behaviour remains defined by
[product.MD](../../product.MD); the architectural boundaries remain those in
[docs/architecture.md](../architecture.md). These decisions resolve M1 details
that the starting pack left to implementation.

## Passwordless authentication, no email

The household does not run an email service and does not want email/password
login. Better Auth is used with the passkey plugin and passwordless registration.
The first administrator and any later account are created by an administrator or
an operator CLI command, which produces a single-use enrollment link bound to an
existing account. The link contains a random token; only its SHA-256 hash is
stored, and it expires and is revoked when replaced. Opening it on a device
registers a passkey and, in the same ceremony, creates a session. Sign-in is by
passkey.

PocketID, or another OIDC provider, can be configured through environment
variables. It signs in only accounts that already exist in Keurio. OIDC account
linking uses the configured provider and email claim; new OIDC users are not
created. A missing/disabled account is refused. Email is an account identifier
only: Keurio sends no email, has no password login, and has no reset-email flow.
The accidental deployment of an email/password provider is avoided by leaving
`emailAndPassword` disabled.

Recovery is operator-level and runs inside the app image:

```text
npm run keurio -- users enroll --email user@example.com --purpose recovery
```

The operator can also promote/demote, disable/enable, revoke sessions and clear
passkeys. The last enabled administrator cannot be disabled or demoted through
the app. App administration never implies access to private projects.

## Identity model

`identity.principal` is the stable actor and permission target for humans, agents
and the system. A human principal's ID is the Better Auth user ID. Project grants
and audit/comment authorship refer to principals, not directly to the human user
table. This makes the M2 agent identity a new principal plus service credential
rather than a rewrite of grants and audit.

For M1 a principal has one role per project; multiple simultaneous role grants
are not exposed. The role/permission vocabulary is code-owned and includes the
future research, offer and monitoring permissions so the same vocabulary can be
reused. No service-credential UI or agent authentication is implemented in M1;
that is M2. The seeded `system` principal gives operator and migration actions an
attributable actor.

## Capture URL and offers

A URL supplied at capture time is stored as an unverified product reference
(`products.product.source_url`), not as an offer. It is retained without network
access and is not treated as a comparable retailer listing or a price. Offers,
seller identity, variant comparability and monitored prices arrive with the
offers module (M3). This avoids inventing offer facts during quick capture.

## Project completion

The `purchased` workflow stage is the explicit completion state. Recording a
purchase, selecting a product or moving another project never changes the stage
automatically. The UI offers a separate "mark purchased and complete" action, and
purchase registration separately offers to run it. Monitor pausing (M3) must be
another explicit effect from the same flow. A project with multiple selected
products stays open until someone completes it; a purchase record belongs to one
product.

## Money, time and migrations

Money is stored as an integer minor-unit amount plus explicit currency; the
application uses exact decimal parsing and Intl formatting, never floating-point
arithmetic. Timestamps are stored in UTC (timestamptz for application tables) and
displayed in `APP_TIMEZONE`. Display money uses the explicit stored currency, not
an implicit conversion.

Migrations are explicit SQL files under `drizzle/`, one owner per file, applied
by the Drizzle migrator through `npm run db:migrate`. Each migration starts with
`-- owner: <module>`. Better Auth's generated schema is incorporated into the
identity migration and the identity module; it is not regenerated at runtime.
The `platform.keurio_migrations` table records applied migration hashes.

## Consequences and limits

- No email means no password reset or invite email; enrollment links are distributed
  by the operator/administrator out of band. The UI warns that links are
  single-use.
- PocketID must have the Keurio callback URL registered and must be reachable from
  the app; this cannot be validated against the real household PocketID from the
  development environment. The E2E suite covers the flow with a local OIDC mock.
- One grant per principal/project is a deliberate M1 simplification.
- Capture links are not offers and are not enriched in M1.
- The main open integration risk is still real-world extraction/agent recovery;
  M0 recorded a bounded spike, not production reliability.

## Later addition: explicit test-only auto sign-in

A manual test environment requested after the M1 review is gated by the exact
environment value `TEST_ENVIRONMENT=true`. When set, it seeds a test administrator
and non-admin member and exposes a test-only Better Auth endpoint that creates a
real session for one of them without a passkey. The app shell shows a warning and
a switcher. The endpoint and UI are absent when the flag is not exactly `true`.
This mode intentionally bypasses authentication and is for a private LAN or local
machine with disposable data only; it is never enabled in the shipped Compose or
CI deployment defaults. It is not a production authentication path.
