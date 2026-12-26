# Keari

**Discover. Compare. Decide.**

Keari is a self-hosted household purchase manager: a globally prioritised purchase
board, product research and comparison, a shared wishlist, price history and
explicit purchase records. It is built for a household owner and partner, with
separate identities for people and agents.

The project is a clean-sheet implementation. It is not a fork of, or runtime
dependency on, Kapo.

## Status

M0, M1 and M2 of the [roadmap](docs/roadmap.md) are implemented: project
requirements with MoSCoW, the manual qualification matrix, sourced product
specifications, manual field-equivalence linking, specification comparison,
sourced reviews, agent identities/tokens with a bearer research API, reviewed
research proposals with an attention inbox, authenticated MCP tools and
admin-configurable project-role permission collections. M3 (offers and price
monitoring) and M4 (release hardening) are not implemented.

Implemented in this repository:

- Capture a purchase project by title, or a product by name/URL, with no network
  dependency and no mandatory fields beyond a title or a name/URL.
- Project board (workflow columns) and one household-wide priority list. Moving a
  card changes only its stage; reordering is a separate action.
- Project-scoped products with candidate/shortlisted/selected/rejected status,
  target price, source URL, uploaded image, image URL fallback, and manual editing.
- Project sharing with scoped roles (owner, contributor, researcher, price
  monitor, purchase manager, viewer), default-deny grants and app roles.
- Passkey account bootstrap and sign-in, PocketID/OIDC sign-in when configured,
  no email/password login, no email sending. Operator-issued single-use
  enrollment links and CLI recovery commands.
- Wishlist as a view of selected products, partner purchase registration,
  purchase correction/void history, and an explicit "mark purchased and complete"
  action.
- Markdown comments with edits and revision history, durable activity events,
  actor/initiator/time/reason provenance, and an activity feed.
- Project cover and product image upload with local media storage, plus the
  existing external product image URL fallback.
- Project requirements grouped by MoSCoW, editable requirement text and expected
  value, accessible ordering, manual qualification status/notes per product,
  known Must conflicts, unresolved Must assessments and stale assessments after
  requirement changes. Qualifications never select, reject or complete a
  product/project automatically.
- Product specification claims with free-text field labels, optional units,
  source links/titles/publishers/dates, source-backed comparison, multiple
  claims per product/field (conflicts shown), and manual linking/unlinking of
  equivalent field labels while preserving original labels.
- Sourced product/project reviews with title, summary, observations,
  limitations, publisher, retrieval date, source link, inline title editing and
  archive.
- Admin-managed agent identities with revocable, hashed, scoped tokens; project
  owners can grant agents project roles; the effective permission set is the
  intersection of the project role and token scopes.
- Bearer-authenticated agent API for reading accessible projects/context,
  adding products, sourced specifications and reviews, and submitting research
  proposals. Agents cannot call admin APIs, edit requirements/qualifications,
  select/reject products, review proposals or change project workflow/priority.
- Research proposals (candidate, qualification and finding) with human
  accept/dismiss review, preserved agent author/source, explicit resulting
  entity links, stale qualification detection after requirement changes and
  audit. The Attention tab combines pending proposals with derived Must
  conflicts, unresolved Must assessments, stale assessments, stale proposals
  and conflicting specification claims.
- Admin-configurable permission collections for the Contributor, Researcher,
  Price Monitor, Purchase Manager and Viewer project roles; the Owner role keeps
  full control. Changes apply immediately to all existing grants, are audited,
  and combine with agent token scopes. App admins still have no project access.
- Archive/restore, search within accessible projects, account settings, admin
  account management and passkey management.
- Inline click-to-edit for project titles, product names and the account display
  name; Enter or click-away saves, Escape cancels.
- Auto dark mode with Auto/Light/Dark switcher in the profile overflow, a Profile
  settings entry, and fixed mobile bottom navigation.
- UI copy is intentionally limited to labels, values, controls, errors and
  necessary status. There are no subtitles, explanatory paragraphs, helper hints
  or instructional empty states.
- Docker Compose deployment, a public container image build, migrations, CI, and
  unit/integration/E2E test suites.

Not implemented (planned later):

- Retailer offers, extraction rules, monitoring, verification and price charts
  (M3). The [M0 extraction spike](spikes/extraction/README.md) is a disposable
  feasibility test, not monitoring.
- AI/provider configuration/repair/verification. Manual workflows work without
  any model endpoint.
- Email, guest/public sharing, gift concealment, purchase orders, payment
  integration, product catalogue deduplication, multiple households/boards, and
  product-level permission UI.

## Documentation

| Document | Purpose |
|---|---|
| [product.MD](product.MD) | Product scope, principles and behaviour |
| [AGENTS.md](AGENTS.md) | Binding instructions for coding agents |
| [docs/architecture.md](docs/architecture.md) | Stack and module boundaries |
| [docs/data-model.md](docs/data-model.md) | Logical ownership and invariants |
| [docs/ux.md](docs/ux.md) | Interaction and navigation principles |
| [docs/roadmap.md](docs/roadmap.md) | Milestones and acceptance tests |
| [docs/review.md](docs/review.md) | Initial product/architecture review |
| [docs/decisions/2026-12-24-m1-boundaries.md](docs/decisions/2026-12-24-m1-boundaries.md) | M0/M1 decisions made during implementation |

The included [keari-logo.png](assets/keari-logo.png) was the starting mark. The
application now uses a blue kea mark in [public/keari-mark.svg](public/keari-mark.svg);
it is an SVG mark, not a finished brand system.

## Requirements

- Docker with the Compose plugin, for deployment.
- Node.js 24 and npm 11, for development and tests.
- A browser with passkey/WebAuthn support for sign-in.
- HTTPS (or localhost) for passkeys. A home server should terminate TLS at its
  existing reverse proxy.

## Run with Docker Compose

The public image is published by GitHub Actions to
`ghcr.io/trustadz/keari:latest`. The Compose file can also build from source.

```bash
git clone https://github.com/Trustadz/keari.git
cd keari
cp .env.example .env
```

Edit `.env`:

- `APP_URL` must be the exact public origin users open in the browser, for
  example `https://keari.home.example`. It controls cookies, CSRF, passkeys,
  enrollment links and the PocketID callback. Do not include a trailing slash.
- Set a long random `BETTER_AUTH_SECRET` and a database password.
- Set `POSTGRES_*` and optionally `APP_HOSTNAME`.
- If `POCKETID_ISSUER`, `POCKETID_CLIENT_ID` and `POCKETID_CLIENT_SECRET` are set,
  PocketID sign-in is enabled. All three must be set together.

```bash
docker compose pull
docker compose up -d
```

`docker compose pull` fetches the application image and PostgreSQL. If you prefer
to build locally, use `docker compose up -d --build`. The `migrate` service applies
versioned migrations before the app and worker start.

Create the first administrator and get a single-use enrollment link:

```bash
docker compose exec app npm run keari -- bootstrap \
  --name "Your name" --email you@example.com
```

Open the printed link in a browser on the device that should hold the first
passkey. There is no password and no verification email. The link is single-use
and expires; Keari stores only its hash. After the first admin exists, the
bootstrap command refuses to run again.

If you use an existing reverse proxy, point it at the Compose app port (default
`3000` on the host) and set `APP_URL` to the public URL. The Compose file maps
`./backup` to `/backup` for later backup work and keeps uploaded images in the
`uploads` named volume at `/data/uploads`. The automatic backup/restore command
and restore drill are M4 work and are not implemented here.

### PocketID

PocketID is an OIDC provider. Configure a client with the callback URL:

```text
${APP_URL}/api/auth/callback/pocketid
```

Then set `POCKETID_ISSUER`, `POCKETID_CLIENT_ID` and `POCKETID_CLIENT_SECRET`.
Users must already have a Keari account with the same email identifier;
PocketID sign-in does not auto-create accounts and does not bypass project
grants. The E2E suite validates this flow with a mock OIDC provider. The real
household provider still needs to be connected and tested on the home server.

### Sign-in, recovery and administration

Keari has no email capability and no email/password login. Accounts are
passwordless:

```bash
# Give an existing account a new single-use passkey enrollment link
docker compose exec app npm run keari -- users enroll \
  --email user@example.com --purpose recovery

# Create an account and get an invite link
docker compose exec app npm run keari -- users create \
  --name "Partner" --email partner@example.com --role user

# Other operator commands
docker compose exec app npm run keari -- users list
docker compose exec app npm run keari -- users promote --email user@example.com
docker compose exec app npm run keari -- users disable --email user@example.com
docker compose exec app npm run keari -- users clear-passkeys --email user@example.com
```

Application roles are Admin and User. App administration does not grant access to
private projects; project access is always a separate grant. The last enabled
administrator cannot be disabled or demoted through the app.

## Test environment (manual testing only)

Setting `TEST_ENVIRONMENT=true` enables a deliberately unsafe, test-only mode:

- Visiting the app without a session automatically signs in as the seeded
  `Test Admin` (`test-admin@keari.local`, app role Admin). No passkey is
  required.
- A test bar appears at the top of every app page. Its action switches the
  current session to the seeded non-admin `Test Member`
  (`test-member@keari.local`, app role User) and back.
- The accounts are created idempotently on first use. If they were disabled or
  had their app role changed during testing, the next test sign-in restores their
  enabled state and expected role.
- The endpoint is `/api/auth/test-login`. It does not exist when
  `TEST_ENVIRONMENT` is absent or not exactly `true`.

This is only for a private LAN or local machine with disposable data. It bypasses
normal sign-in, so never expose it to the internet, a shared network or real
household data. Keep `TEST_ENVIRONMENT` unset for normal deployments. The flag is
required; it is not inferred from the environment or the URL.

For a disposable LAN test stack, use the test-only Compose overlay. It points the
app at `keari_manual`, sets `TEST_ENVIRONMENT=true` and the LAN APP_URL, and
builds the local worktree:

```bash
docker compose -f compose.yaml -f compose.test.yaml up -d --build
```

Never use this overlay with real household data. The automated test-env E2E uses
the same isolated test database as the other E2E tests. The test-only accounts
use `test-admin@keari.local` and `test-member@keari.local`.

## Agent API

Administrators create agent identities and one-time-visible bearer tokens under
**Settings → Agents**. The token scopes are checked together with the project
grant. A project owner then grants the agent a project role from the project
Share dialog. Agents have no app-admin rights.

```text
GET  /api/agent/v1/projects
GET  /api/agent/v1/projects/{projectId}
POST /api/agent/v1/projects/{projectId}/products
POST /api/agent/v1/projects/{projectId}/specifications
POST /api/agent/v1/projects/{projectId}/reviews
POST /api/agent/v1/projects/{projectId}/proposals
```

The token is sent as `Authorization: Bearer <token>`. Tokens are stored only as
SHA-256 hashes, can be revoked, and have no implicit access to projects. The
token scope and project role must both permit the operation. The API intentionally
does not expose requirement, qualification, selection, workflow, priority or
admin mutations. Proposal submission is available; human reviewers accept or
dismiss proposals in the Attention tab. The same bearer token can connect to
the MCP endpoint described below.

## MCP

The official MCP v2 server SDK serves authenticated Streamable HTTP at:

```text
http://<host>/api/mcp
```

Connect with `Authorization: Bearer <agent token>`. The MCP tools use the same
project grants and token scopes as the HTTP agent API and call the same
application use cases:

- `list_projects`
- `get_project_context`
- `add_product`
- `add_research_fact`
- `add_research_review`
- `submit_research_proposal`

There is no MCP tool for accepting/dismissing proposals, editing requirements
or qualifications, selecting products, changing workflow/priority or managing
agents. The endpoint is stateless and requires no human session.

## Local development

```bash
npm install
cp .env.example .env
# Use localhost values and set TEST_DATABASE_URL for the disposable test database.
docker compose up -d db
npm run db:migrate
npm run dev
```

Run the worker separately when needed:

```bash
npm run worker
```

The development `.env` in this checkout points at the local Compose database.
The app uses `APP_TIMEZONE` for display and stores timestamps in UTC. All money
is stored as currency plus exact integer minor units, never as a floating-point
amount.

## Tests and checks

The suite is designed to run without AI/provider availability:

```bash
npm run test:unit          # pure money/role/event and import-boundary fixture tests
npm run test:integration   # real disposable PostgreSQL, application use cases
npm run test:e2e           # Playwright Chromium + WebAuthn virtual authenticator
npm run verify             # typecheck, lint, boundaries, unit, integration, production build
```

Integration and E2E tests use `TEST_DATABASE_URL`, never the main database; the
setup and E2E preparation scripts refuse to reset a database whose name does not
end in `_test`.

E2E starts its own app on port 3100 and a local mock PocketID provider on port
3200, using a fresh test database. It needs a production build and Playwright
Chromium. For a workspace browser cache, run with
`PLAYWRIGHT_BROWSERS_PATH=./.playwright-browsers` after
`npx playwright install chromium`. The mock provider is test-only and is not in
the application image.

Unit tests include a negative import fixture: a module-to-private-module import
must make dependency-cruiser fail. The real boundary check runs as
`npm run lint:boundaries`.

CI in `.github/workflows/verify.yml` runs typecheck, lint, boundaries, unit,
integration, production build and E2E against a PostgreSQL service. The image
publish workflow is separate.

## Architecture and decisions

Keari is a modular monolith. The Next.js web entry point and the pg-boss worker
are entry points to the same codebase with one PostgreSQL database. Modules own
their data and expose typed application interfaces; cross-module orchestration
lives in `src/application` and the composition root, not in routes or jobs.

Key implementation decisions are recorded in
[docs/decisions/2026-12-24-m1-boundaries.md](docs/decisions/2026-12-24-m1-boundaries.md)
and [docs/decisions/2026-12-26-keari-ui-media.md](docs/decisions/2026-12-26-keari-ui-media.md).
In particular: passkeys/PocketID instead of email/password or email links, a
principal table for future agents and scoped grants, capture URLs stored as
unverified product references rather than offers, and the purchased workflow
stage as the explicit completion state.

## M0 extraction spike

[spikes/extraction/README.md](spikes/extraction/README.md) records the one-off
retailer feasibility run for bol.com, Coolblue and Amazon.nl on the Sony
WH-1000XM5. JSON-LD worked for two sites; Amazon needed CSS selectors. A broken
selector, repeat check, fresh page and a deterministic candidate-rule repair were
exercised. No AI endpoint was configured, no site was bypassed, and the result is
not a promise of production monitoring coverage.

## Deployment notes

- Compose services: PostgreSQL, one-shot migrations, app (web/API entry
  point), and worker. The browser/extractor isolation runtime required for
  untrusted pages is not part of M1; add it with M3 before rendering third-party
  pages.
- The app and worker are non-root. The database port is bound to localhost only.
- The image contains the app, worker, CLI and migration files; secrets are
  supplied at runtime, not baked in.
- Uploaded images live under `UPLOAD_DIR` (`/data/uploads` in Compose). Project
  and product image routes enforce project membership; uploads are limited to
  PNG, JPEG and WebP, 5 MB, and checked by file signature. There is no image
  resizing, antivirus scan, asset deletion/cleanup or CDN in this version.
- The repository is public and the image is intended to be pullable without
  credentials. Do not commit the local `.env`, backups, Playwright browsers or
  extracted evidence.
- Passkeys and OIDC require stable public origins. If a reverse proxy changes
  the public hostname, update `APP_URL` and the PocketID client before adding new
  passkeys.

## License

MIT. See [LICENSE](LICENSE).

Feedback from actual household use is the next input. The board and purchase
workflows are intentionally small; tell us where capture, comparison or the
partner flow still costs too much effort before extending the product.
