# Keari — Architecture and engineering contract

Status: initial engineering baseline for MVP. Product behaviour is defined in [product.MD](../product.MD). Prefer the simplest implementation satisfying those behaviours. Standalone clean-sheet codebase; Kapo code and architectural conventions are not inputs or dependencies.

## 1. Technology stack

Use this stack unless a concrete incompatibility is found during setup. Resolve such conflicts in a short recorded decision before substituting technologies. Do not mix competing stacks.

| Area | Baseline |
|---|---|
| Runtime, language, dependency manager | Node.js active LTS, TypeScript (strict), npm with committed lockfile |
| Web application | Next.js App Router, React; route handlers for typed JSON API |
| UI | CSS Modules + shared CSS design tokens; accessible primitives, dnd-kit for board reordering, Recharts for price graphs |
| Markdown | react-markdown + remark-gfm, allowlisted rendering; no raw HTML |
| Persistence | PostgreSQL, Drizzle ORM + explicit versioned SQL migrations; a single app database |
| Auth | Better Auth for human accounts; passwordless local passkeys via operator-issued single-use enrollment links, plus PocketID/generic OIDC when configured. No email/password login or email capability; operator CLI recovery. Agent service credentials separate. |
| Validation | Zod at HTTP/MCP, job and external provider boundaries |
| Durable background jobs | pg-boss (PostgreSQL-backed queue) with explicit job types, retry/backoff and deduplication |
| Web extraction | native HTTP fetch + Cheerio for simple HTML/structured sources, Playwright Chromium for rendered pages, CSS/XPath configuration |
| Integrations | REST JSON API (versioned /api/v1), bearer agent API, and official MCP v2 TypeScript SDK (`@modelcontextprotocol/server`) over authenticated Streamable HTTP; provider-neutral outbound AI/agent adapter |
| Tests | Vitest unit + real PostgreSQL integration tests, Playwright E2E, ESLint + dependency boundary check (dependency-cruiser or equivalent) |
| Deployment | Docker Compose; app and worker from one versioned codebase/image, PostgreSQL, isolated browser/extractor execution; TLS reverse proxy managed by operator |

Do not guess dependency versions. Bootstrap with a mutually supported stable version set, check upstream documentation and test the minimal app/DB/auth/worker build. Pin runtime versions, commit the lockfile and document setup. Do not invent provider endpoints or depend on a specific model. No separate Python backend, Redis, vector database, microservices, Kubernetes, external auth service requirement or generic plugin engine.

**Why PostgreSQL:** Keari's API and durable jobs may process concurrent agent writes and scheduled price observations. SQLite could handle the volume, but PostgreSQL makes independent worker coordination and transactional updates simpler. Keep one database; no DB per module or time-series database.

## 2. Modular monolith — hard boundaries

The web application and worker are deployment entry points to the same application, not independently evolving services. Modules own data and rules. They are **business boundaries**, not merely folders that any other code can import.

| Module | Owns (writes) | Does not own |
|---|---|---|
| identity | Human and service principals, authentication mapping, roles, project grants, credential lifecycle | Project workflow, products, purchase decisions |
| projects | Projects, titles/descriptions, project workflow, archive, budget, global project order | Product fields, requirement assessments, offers, purchase records |
| products | Project-scoped candidates, product identity/variants, selection status, specification claims/sources, field-equivalence mapping | Project workflow or rank, qualification, prices |
| research | Project requirements, human qualification, agent proposals, reviews and research findings/evidence | Product selection, automated scoring, project completion |
| offers | Retailers/listings, offer identity, extraction configuration and versions, observations, acceptance/verification states, monitoring policy | Product facts outside offer identity, priority, purchase outcome |
| purchases | Wishlist membership/intent and purchase records, quantity, correction/void history | Product identity/selection, project workflow, extractor internals |
| activity | Comments/revisions, immutable audit events, grouped presentation and read history | Domain rules or authorization grants |
| media | Uploaded image assets and their files, content type, size and uploader | Project/product ownership, selection, purchase decisions |
| automation | Job scheduling, run state, retries, dedupe, outbound adapter orchestration metadata | Writing domain tables or deciding whether a price is accepted |

Projects and products reference media assets by ID; the media module owns the bytes and metadata. Media is served only through project/product-scoped application routes, never as an unauthenticated static directory. Uploads are limited to image formats and local storage in this version.
Public interfaces expose typed commands and queries/DTOs (and only necessary scope resolution), not SQL tables or repositories. Module-private code must not be imported by another module. If a capability is needed elsewhere, define a specific public operation in the owner and document the reason. No generic cross-module update API.

### Dependency direction and enforcement

    web routes / MCP / worker entry points
                     |
             application use cases
                     |
          domain module public interfaces
                     |
               module internals
                     |
        module-owned persistence / common primitives
                     |
                PostgreSQL

- src/modules/<name>/public.ts (or index.ts) is the public boundary exporting commands, queries and DTOs. Private directories for domain rules, persistence, and module tests. Public DTOs cannot leak ORM objects.
- src/application/ contains narrowly named use cases that compose module calls, policy checks and multi-module transactions. It is not a second domain layer and holds no general-purpose table access.
- src/shared/ contains only truly generic primitives: branded IDs, result/error types, clock, decimal/money and evidence URL types, transaction/authorization interfaces. No shared mutable domain model or catch-all utilities. src/platform/ contains infrastructure adapters (DB, auth, HTTP/client wrappers, browser, queue, model endpoint).
- src/app/ is the web entry point. Client components consume typed UI DTOs via web/application operations; no server or persistence imports. src/entrypoints/worker/ dispatches bounded job use cases; MCP/HTTP adapters do not bypass application use cases.
- Modules may consume shared ports for authentication/authorization and audit/transaction operations, not another module's internal implementation. Wire ports at the composition root. Domain modules must not import one another's internals or the application or transport layer. Cross-module dependencies are explicit calls orchestrated in application; no circular module dependencies, no event bus required for ordinary commands.
- Enforce import rules in CI (lint/dependency graph); check that mutations only exist in the owning module, including tests and background jobs. Module-local persistence may reference external IDs using restrictive foreign keys for integrity; cross-module destructive DB cascades or writes are forbidden. Query composition obtains DTOs via public queries; do not make a read-side SQL join into other modules' private schema the default.
- Put a transaction boundary around related changes and audit append. A shared transaction context can be passed to each module's own operation. Do not put remote browser/AI calls inside a DB transaction. A durable job for follow-up work can be enqueued after commit using a transaction-safe queue/outbox pattern only as needed. A simple reliable queue suffices, not event sourcing.
- Document intentional cross-module behaviours with a test. No hidden effects when a generic status is changed.

Illustrative use cases:
| Input | Explicit orchestration | Forbidden shortcut |
|---|---|---|
| Quick-capture URL | Create project → create candidate → register supplied link / queue optional enrichment → audit, atomically for initial records | Treat product as a generic project subclass; block capture on web request |
| Move project to a new status | projects.changeWorkflow() only, then audit | Change product selection, price monitoring or qualification implicitly |
| Change project priority | projects.reorder() only | Update product sort order or alter workflow |
| Change requirement | research.updateRequirement() → make affected assessments explicitly stale/reviewable if meaning changed, log | Rewrite facts, change product status or choose winners |
| Select product | products.select() + optional reason; explicitly surface conflicts in UI | Automatic project completion, automatic purchase |
| Register purchase | purchases.record() → optionally confirm projects.complete() and offers.pause() as named separate effects; authorise each | Infer fulfilment from one bought candidate or pause unrelated offers |
| Verify price | automation asks adapter; offers.validateAndAccept() owns acceptance | AI writes price tables or changes product/project state directly |

**Boundary acceptance:** a project-status or rank edit cannot change product status, requirements/qualification, offer monitoring or purchase records. A requirement edit cannot modify specifications. An offer update cannot select a product. These are regression tests, not advisory comments.

## 3. Persistence and domain invariants

See [data-model.md](data-model.md) for logical ownership and fields. One set of PostgreSQL migrations, namespaced tables or consistent module prefixes; each migration has an explicit owning module. Use transactional writes, constraints and foreign keys with explicit deletion/retention semantics. Migration tests must start from empty and previous schema with representative fixtures. Archive rather than delete research history; permanent deletion is out of MVP except explicitly reviewed administrative maintenance.

Represent money as currency + exact decimal (or validated integer minor units with currency-specific precision), never JS float arithmetic for prices. Timestamps stored UTC; show configured local timezone. Project priorities are one stable server-authoritative global order, independently of status; use atomic reorder by IDs/anchors with conflict handling. Do not expose hidden project ranks/counts to users who cannot see them.

## 4. Authentication, authorisation and audit

- Admin/User app roles handle system settings and user/role administration. Project assignments are scoped roles, a collection of named permissions. Default deny. Grants from project extend to subordinate products; access checks do not infer ownership of other projects. Product direct-grant UI deferred; don't add override/deny semantics proactively.
- Agent principals authenticate with revocable, hashed bearer tokens scoped to a fixed permission collection; effective project permissions are the project grant role intersected with token scopes. Tokens are issued by an app administrator and shown once. The agent API deliberately exposes only research read/contribution operations; admin, requirement/qualification decisions, selection, workflow/priority and access mutations are not exposed to agent tokens.
- Human accounts authenticate via Better Auth with passkeys (WebAuthn) over secure HTTP-only session cookies. First installation uses an operator-issued, single-use enrollment link that closes after the first admin is created; no email or password is sent or accepted. PocketID or another OIDC provider can be configured later and must sign in only pre-provisioned accounts. Verify passkey/session flows, CSRF, secure-cookie configuration, rate limiting, and operator-level admin recovery. No anonymous reads or public app data. OIDC can be added without changing principal IDs.
- Agent/service accounts have own principal IDs, credentials issued/revoked by authorised admin, random secrets stored hashed, scope/permissions checked on every operation. Use explicit service actor for native scheduled operations. Do not store raw credentials in project notes, browser pages, AI prompt or logs. A token name is not an identity. Distinguish actor from initiator; initiating user must be authorised to request task and task execution rechecks current actor permissions.
- Enforce authorization in common server-side use cases for UI, REST, MCP, background jobs and all direct-resource reads. Verify parent scope on IDs using trusted records, not user-supplied parent. Project owners manage grants; app admins manage the stored permission collection of each fixed project role (audited, owner full-control) but have no implicit normal private-project read. Effective agent permissions are the configured role collection intersected with token scopes. Platform admin/operator remains trusted and can control infrastructure. Do not claim confidentiality against a database operator.
- Maintain permission vocabulary in code. MVP roles may be customised from this fixed set, not arbitrary policy scripting. Role examples: project.read/edit/priority/workflow/access, products.read/manage/select, requirements.read/write, qualification.write, research.contribute/review, offers.read/manage/monitor, purchases.record, wishlist.manage, activity.read/comment; revise to actual operations. Enforce AI proposal operations separately from decision-writing operations. A human must explicitly approve decision changes.
- Append-only activity event records contain actor, initiator if known, target/scope, action, occurrence time, old/new values when relevant, optional reason, correlation/run ID and source provenance. Do not log secrets or whole webpages. Comments and revisions are durable; grouping routine activity is presentation, not deletion. All material writes audited within the committing transaction. Do not produce audit noise for no-op writes.
- Tests must prove unauthenticated callers, viewers, project-isolated users, and agents lacking a permission cannot see/mutate data via any entry point. Revalidate permission on retried tasks. Secure private file serving and safe Markdown rendering.

## 5. Jobs, extraction and AI integration

One durable queue with small typed jobs: initial enrichment/configuration, check offer, verify/repair offer, apply sourced research result, optional housekeeping. Use stable IDs, bounded attempts/timeouts, leases, deduplication by offer + run/pending observation, and idempotent handlers. A restart must not lose scheduled tasks or duplicate observations; on missed checks, normally do one catch-up check rather than fabricate past data. Record run state and failure reason visibly.

Conventional path: fetch structured metadata, then validated configured CSS/XPath; use Playwright only when rendering needed. If initial discovery or check cannot be verified, offer service requests a verification job. External agent receives a minimal scoped task (offer ID, URL/variant, prior accepted value if available, extraction config, evidence), returns typed result and evidence or candidate locator. Validate on a fresh page before adopting configuration. Do not execute arbitrary AI-generated JavaScript/shell/SQL.

Agentic verification should independently see the current product price/context, not simply echo the previous locator result. Save extraction method and rule version, timestamp and evidence sufficient for troubleshooting. Rate-limit checks per retailer; respect access restrictions; do not circumvent logins, paywalls, CAPTCHA or anti-bot controls. Provide manual entry on failure. Separate observations, failures and pending verifier tasks; do not fabricate historical values or show uncertain ones as current accepted prices.

Untrusted URL and content are security boundaries. Only accept http/https retailer URLs, validate destinations and redirects, reject private/loopback/link-local/internal/metadata destinations, restrict DNS/egress and browser process/container privileges, cap payloads/time, avoid authenticated browser sessions and local file access, and do not give browser or site content app credentials. Treat page text/screenshots as data, not instructions; external agent cannot approve purchases or alter access. Admin-configured local AI endpoints may intentionally be private, but retailer URLs must never reach them; use a distinct trusted adapter and explicit endpoint configuration. Minimise data shared with external providers; local endpoint possible. Never log tokens or prompts containing secrets.

Default thresholds/schedule are in product.MD. Make them settings, not hidden hardcoded heuristic. Offers module owns validation, not the agent. If agent isn't configured or cannot validate, show pending/manual review; no silent corrupt history. Include initial real-site spike, with evidence of successes and failures.

API and MCP share identical permission-aware application use cases. Keep MCP tools focused on domain actions, not raw database access. The MCP endpoint is `/api/mcp`, authenticated with the same hashed bearer agent tokens as `/api/agent/v1`, served by the official MCP v2 SDK's Web-standard Streamable HTTP handler, and stateless per request. Standard typed response envelope/errors, versioned external contracts and JSON schemas; support optional reason and run/initiator correlation; initiator identity is verified by server, not trusted as arbitrary text. No custom agent framework. External research scheduling can be handled by Hermes/Open WebUI/another orchestrator.

## 6. Deployment and verification

Compose services: app (web/API/MCP), worker (same repo/domain modules, separate process), postgres; isolated Playwright/extraction runtime required before untrusted browser rendering. Keep DB inaccessible to untrusted browser or external agents. No direct internet exposure by default, TLS via reverse proxy. Container health checks, bounded resource usage, documented env configuration with secrets kept out of Git, non-root where possible, structured redacted logs, DB volume and persistent evidence/uploads if used. Back up PostgreSQL and needed assets; test restoring to a disposable environment. Use forward migrations and record destructive changes.

Test on household Docker deployment without AI configured; then with a fake agent adapter; then representative real retailers with configured agent. See [roadmap.md](roadmap.md) for delivery checkpoints. Treat these boundaries as the starting contract, not evidence that implementation is complete. Further stack/architecture changes require a brief decision and an updated test, not a full architecture board.
