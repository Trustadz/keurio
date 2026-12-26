# Keari — instructions for coding agents

Read [product.MD](product.MD) first, then [docs/architecture.md](docs/architecture.md), [docs/data-model.md](docs/data-model.md), [docs/ux.md](docs/ux.md) and [docs/roadmap.md](docs/roadmap.md). [docs/review.md](docs/review.md) explains the initial review and assumptions. Product is the behavioural source of truth; architecture is the engineering boundary contract. Data/UX/roadmap elaborate rather than override those. If conflicting, state the conflict and resolve the narrowest necessary decision before implementing; document significant changes.

## Non-negotiable product rules

- This is Keari, a clean standalone project. No Kapo clone, imports, shared schema, or runtime dependency. API interaction with other applications is a later integration, not MVP precondition.
- No project/product polymorphic "everything is a project" model. Project workflow and global purchase priority are independent. Changing one must not change the other or product behaviour.
- MoSCoW only organises user requirements. No weights, aggregate scores, automatic suitability ranking, specification-to-requirement mappings, automatic rejection or selection. Known Must conflict is a warning; unknown is distinct. User assessments/decisions override agent suggestions.
- Capture should be quick; optional fields stay optional. Requirements, offers, full research and AI are never prerequisites for saving a simple entry.
- Agent identities and permissions are separate from human credentials; authenticate all application data. Server-side domain operations enforce scope for web/API/MCP/jobs. Agents may produce source-backed facts and proposals, not silently change decisions.
- Accepted price observation means a valid comparable offer, not just a number from a page. Defaults: ≥30% decrease, ≥5% increase, daily conventional checks, 30-day independent verification, failure/identity anomaly recovery. Pending/failed results never corrupt accepted price history. AI configures/repairs/validates rules; do not execute arbitrary agent code. Untrusted URLs/content require isolation.
- Comments and changes carry actor/time/provenance; reasons are optional and prompted where meaningful. Activity is durable. Purchase registration, project completion and monitor pausing are separate explicitly orchestrated actions.
- No unsolicited enterprise functionality or extra settings screens. Build the MVP functionality described in product.MD, review feedback, then extend.
- UI copy is deliberately sparse. Do NOT add subtitles, explanatory paragraphs, helper text, instructional hints, instructional placeholders, or empty-state instructions. Use only labels, values, actions/buttons, errors, and directly necessary status. This applies everywhere and must not be reintroduced unless the user explicitly asks for specific copy. A removed helper paragraph is not an invitation to replace it with a shorter one.

## Work rules

1. Work one bounded vertical slice or issue at a time; identify owning module(s), use cases and acceptance tests before editing. A plan must identify intended changed behaviour and unrelated invariants. No sweeping rewrites to satisfy a small request. Prefer small commits/branches if repository workflow exists; don't invent a heavyweight review or deployment process.
2. Follow the module interfaces and import restrictions in architecture.md. A route, job handler or AI integration calls application use cases, never another module's repositories or DB tables. Only the owning module mutates its records. Document explicit cross-module effects and add boundary regression tests. No duplicated validation/permission logic in UI.
3. Use defined stack and one lockfile. Check actual library docs and supported versions during bootstrap; do not fabricate APIs. Don't add a second ORM/auth/queue/UI framework or major dependency without a reason. Keep code readable, typed, small and tested. No stubs masquerading as implemented functionality.
4. Store secrets outside source, logs and evidence. Use safe fixtures and disposable test DBs. Never wipe production data, run destructive migrations against unknown DBs, create external accounts, make purchases, deploy/release, push changes to other repositories or change real permissions without explicit authority. Do not browse arbitrary local/private network targets from untrusted input.
5. Tests before declaring done: relevant unit/integration, permission and module regression tests; run typecheck/lint/build and E2E for touched flows as feasible. Tests must include failures and real data constraints, not just happy-path mocks. Keep automated checks independent of AI/provider availability and document any unrun checks. Test safe backup and migrations before release.
6. Keep product behaviour and technical contracts current when a material decision changes. Small UI decisions do not need an ADR. Record significant architecture tradeoffs in a short dated decision under docs/decisions/ only if needed. No speculative documentation or invented progress.

## Handoff format

Report concise completed behaviour, files/modules touched, explicit cross-module changes, test commands and actual results, migration or deployment implications, and remaining limitations or next blocking decision. Distinguish tested facts from assumptions. Ask only if a missing decision materially changes the work and cannot safely be deferred or assumed.

User feedback takes precedence over speculative feature additions. A usable increment is more valuable than a long checklist of partially working features.
