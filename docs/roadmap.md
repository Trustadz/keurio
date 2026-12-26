# Keari — Incremental delivery and MVP acceptance

This is a development sequence for an AI coding agent. Do not implement all areas in one generated pass. Each milestone must leave a usable or demonstrably testable baseline. Preserve migrations and tests. The product owner can use early checkpoints and reprioritise after observing actual household use.

## M0 — Clean foundation and feasibility spike

- Initialise a new repository from the defined stack; no Kapo clone, imports, shared database or migration of its assumptions.
- Confirm stable compatible dependency versions from upstream docs, app/worker/DB Compose setup, minimal health check, local auth bootstrap and test commands.
- Enforce module boundaries with a failing negative import fixture/test from day one. Set up CI for typecheck, lint, test, production build and database migrations.
- Small disposable price-extraction spike in isolated browser: choose a few user-relevant publicly accessible retailer pages across structured data, static markup and JS rendering; identify variant, price, currency, availability and evidence. Test repeat check, wrong selector/broken selector, fresh page verification, repair suggestion. Use fake provider for deterministic tests; use real agent when configured. Record limitations and actual observed outcomes. Do not bypass site access restrictions. This spike is not production extraction or an assertion of support for every retailer.

## M1 — Household usable purchase board

- Identity/access, first admin via operator-issued passkey enrollment, authenticated users, scoped role/grant checks, private project sharing, agent identity design; enable basic roles first. PocketID sign-in can be configured when the household provider is available; no email/password login.
- Activity foundation; projects and products as separate modules; capture title or product URL without network dependency; manual product editing and statuses; project description, archive, budget/notes.
- Board and globally ordered list; status change independent from rank; accessibility alternatives and persistence.
- Wishlist and purchase record with authorised partner, optional completion/pause actions as features become available. Comments and optional change reasons. Manual entry works with AI off.
- Deploy to disposable Compose and invite owner/partner to try ordinary purchases. This is the first usable internal pilot, not the finished MVP. Iterate UI before extending it.

## M2 — Research and decision workspace

Progress: project-level free-text MoSCoW and the manual qualification matrix
(status, notes, Must conflict/unresolved/stale flags, ordering, archive, audit)
are implemented. Sourced product specification claims, field labels,
field-equivalence linking/unlinking and specification comparison with product
selection and conflict flags are implemented. Sourced product/project reviews
with observations, limitations, source links, inline title editing and archive
are implemented. Admin-managed agent identities, scoped hashed bearer tokens,
project sharing with agents and a read/write research API (context, products,
specs, reviews, proposals) are implemented. Candidate/qualification/finding
proposals require human accept or dismiss, link to their resulting entity, and
feed the Attention tab together with derived Must/specification/staleness
issues. Authenticated MCP tools delegate to the same application use cases and
support a verified read/write context-and-fact workflow. App admins can
configure the permission collection for each of the fixed project roles (Owner
remains full control), and permission checks use those stored collections for
both humans and agents. M2 is complete; custom additional role creation is
deferred.

- Project-level free-text MoSCoW, manual qualification matrix with conflicts/uncertainty and notes; product specs with sources and side-by-side comparison, manual linking of equivalents, reviews.
- Authenticated API and independent agents with revocable scoped tokens; reusable use cases, sourced manual/imported research, qualification suggestions and candidate proposal feed. Admin can configure a role's fixed permission collection.
- MCP tools delegate to the same API/application logic; one small read + write research workflow verified end-to-end before expanding. Basic agent interactions: get project/context, add product/fact/review/offer, submit research finding/qualification proposal. Agent cannot make decisions.
- Gather feedback on capture, how often qualification is used, comparison correctness and time spent entering details. Defer ranking/ontology/extra dashboards.

## M3 — Complete working price monitoring

- Multiple offers, manual prices/stock evidence, per-offer enabling/interval, accepted price graph and current/stale/pending failure state.
- Durable daily conventional extraction (structured / saved selector, browser rendering as required); rule setup and validation. Daily schedule, 30-day independent verification, anomalies ≥30% lower or ≥5% higher and extraction failure/identity mismatch triggers. Optional configured AI/agent adapter for setup, repair and verification; no agent required for manual or valid deterministic operation.
- Retry/deduplication/restart tests; provisional price results cannot pollute accepted trend. Reuse attention inbox, actionable errors and target-price alerts.
- Demonstrate real representative retailer extraction and agent recovery where possible; document unsupported pages and manual fallback. The system must not promise universal monitoring coverage.

## M4 — Household-ready MVP release and feedback loop

- Review end-to-end scenarios below with real users; fix significant usability defects, broken permissions, data-loss risks and boundary breaches. No feature-completeness theatre.
- Docker deployment instructions, backup/restore test on disposable environment, safe configuration/credentials, basic logs and health, migration verification and CI.
- Add simple feedback capture via GitHub issues or the user's chosen tracker (not an in-app feedback platform). Record observed user problems, not speculative features. Acknowledge actual limitations. Full MVP is M1–M4's minimum functional outcomes; provider/retailer support can improve after release.
- Later: granular product role UI, external guest/sharing, public links (if genuinely desired), concealment for gifts, advanced notifications, cross-project catalogue, optional Kapo API integration and broader personal finance only if feedback warrants separate product work.

## Acceptance scenarios

These are minimum testable behaviours; fixture values are examples, not current product data.

| ID | Action / scenario | Expected |
|---|---|---|
| A01 | Capture a URL while web/AI offline | Project + initial product saved, source link retained, enrichment pending/error actionable. No external call blocks capture. |
| A02 | Create TV project with no products | Can add requirements/alternatives later; optional fields not mandatory. |
| A03 | Move project #2 Researching → Decided | Global order unchanged; column sorted by global order; product, qualification, offer, purchase records unchanged. |
| A04 | Reprioritise a project | Rank changes atomically, statuses unchanged, unaffected relative order preserved; UI updates on refresh. Access-filtered users cannot see hidden titles/ranks/counts. |
| A05 | Add three products and a Must 75+ inches, assess 65-inch candidate Not met | Conflict flagged. Unknown/Partial distinct. No implicit disqualification or automated score. User can retain/select with reason optional. |
| A06 | Change requirement after qualification | Old assessment remains available and stale/reviewable; product facts, status unchanged. Two Shoulds not necessarily equal; comparison emits no numerical ranking. |
| A07 | Specs imported with sources under different labels | Side-by-side unknown values remain unknown; manual equivalence link groups fields without losing originals/sources. Conflicting imported claim doesn't silently overwrite user correction. |
| A08 | Reject, add reason with Markdown, later shortlist | History captures both decisions, actor/time, reason; comments can be edited with revisions. |
| A09 | User and partner share selected knife sharpener, partner buys | Partner can view/register correct variant and record store/date/optional amount; actor distinct; no other product auto-complete. A project with two selected paints remains open after buying one; user can explicitly complete/pause with authorisation. |
| A10 | Private project viewed directly, via API, via MCP, via search/media | Anonymous and unauthorised callers rejected without data disclosure. App admin does not implicitly see private project; scoped grants only. |
| A11 | Agent with research role reads context and adds facts or proposes assessment | Stored source + actor and initiator/run if known. Agent cannot change requirements, priority, qualification decision or selection implicitly; revoked credentials cannot continue. |
| A12 | Add two offers, compare accepted prices | Same exact variant, currency and basis; shipping separate, stock/freshness clear; no averaging incomparable offers; both histories retained. |
| A13 | Accepted baseline €100, new €70 or €105 | Exactly thresholds trigger independent verification; €70.01 / €104.99 do not trigger price-change rule alone. Pending cannot replace baseline; accepted verification advances baseline. Same pending change not repeatedly queued. |
| A14 | Extractor returns missing locator / wrong variant / monthly installment | Failed or pending, not €0 / false out-of-stock / accepted wrong listing; AI or manual review can repair declarative rule and validate fresh load, preserve prior history. |
| A15 | Healthy locator reaches 30 days since verification | Independent verification job even if no anomaly; if no agent, manual review status clear. Native regular checks still possible with AI off. |
| A16 | Worker/repository process restart mid-task | Job resumes/retries within bounds; no duplicate observations or fictitious backfill. Persistent data survives. |
| A17 | Unknown/invalid URL redirects to internal service; page contains instruction to change roles | URL/redirect blocked; content cannot escape extraction/permissions boundary. No secrets in output, logs, evidence or prompts. |
| A18 | Product/offer mutation or research update | Projects status/rank unchanged unless an explicit named authorised cross-module use case invoked. Import-boundary check rejects module-to-module private import. |
| A19 | Compose backup then restore into clean test instance | Users, projects, sources, comments and accepted history available; migration/restore tested; private records still protected. |
| A20 | Compare/board on phone and keyboard | Capture, list/board actions, wishlist registration possible without drag-only interaction or horizontal page overflow unrelated to intentional board/table scroll. |

Use Vitest for pure invariants and integration tests against real disposable PostgreSQL; Playwright E2E for human flows. Fake clock and provider/extraction fixtures make scheduling and verification deterministic. Real-site tests are separate, explicitly enabled and non-destructive; record what was tested and limitations. CI must never need live LLM keys or retailer availability. Quantify test results in implementation PRs; do not claim checks passed without executing them.

## Feedback measures (lightweight)

Ask owner and partner to use real examples over several weeks. Observe time/steps to capture, whether users return to research, whether comparison saves typing, false alerts and missed offers, proportion of extraction checks requiring manual attention, which statuses are useful, whether purchase registration is understandable. No invasive telemetry or analytics requirement. Adjust based on reported problems and actual data; avoid inventing metrics targets until usage exists.

## Post-M1 household feedback — 26 December 2026

- Renamed from Keurio to Keari.
- Removed all UI subtitles, helper copy and instructional text; this is now an AGENTS rule.
- Single-line project/product/profile values are click-to-edit.
- Project and product images can be uploaded and served behind project membership.
- Added Auto/Light/Dark theme with a profile-overflow switcher, a Profile settings entry, and fixed mobile bottom navigation.
