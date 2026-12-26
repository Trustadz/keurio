# Keari — Logical data model

This is a conceptual ownership map and invariant list, not physical SQL DDL. Create only the tables needed by each implemented slice. Use clear IDs, module-owned repositories, restrictive cross-module references and explicit transactions. Do not use a generic "everything is a project" schema or untyped key-value database. Optional flexible specification data is a domain feature, not justification for storing all entities in JSON.

## Entity map

    Project (0..n) ── Product/Candidate (0..n) ── Offer (0..n) ── Observation
       │                    │                           └── ExtractionRule / CheckRun
       ├── Requirement     ├── SpecificationClaim ── Evidence
       │       │            ├── Qualification ─────── Requirement
       │       └────────────┘
       ├── WishlistIntent ─── selected/intended product references
       └── Purchase ───────── product + optional offer
    Actor ── RoleAssignment (scope) ── Project [subordinate product]
    Comment / AuditEvent ── explicit project or product scope

Relationships use IDs and public DTOs across module boundaries. Logical ownership below is the write authority.

## Research proposals and attention

- **Proposal:** project, optional product, kind (`candidate`, `qualification`, `finding`), title, rationale, JSON payload, optional source, creator, status (`pending`, `accepted`, `dismissed`), reviewer/note/time and accepted entity type/ID. Payloads are validated by kind. Qualification proposals record the requirement revision they were based on. The original agent/human author is preserved. Acceptance performs the explicit domain operation and links the result; dismissal has no domain effect. Accepted/dismissed proposals are never silently rewritten.
- **Attention:** derived per request from the project's requirements, qualifications, specification claims and pending proposals. It reports Must conflicts, unresolved Must assessments, stale assessments, stale qualification proposals, conflicting claims for the same product/field and pending proposals. It is not a stored notification queue in this increment.

## Identity

- **ProjectRole:** six fixed role IDs with a stored permission collection and last-updater. Seeded from the defaults in migration `0013`; app admins edit the collection, owner is immutable. Grants reference the role ID, so role changes apply to existing grants. Custom additional roles are deferred.
- **AgentToken:** agent principal, token name, SHA-256 hash, fixed permission scopes, creator, created/revoked/last-used timestamps. Token secrets are never stored. Effective permission is the project role intersected with token scopes. Agent identities are principals of kind `agent`; they are shared into projects like humans but cannot receive app-admin rights.

- **Principal:** ID, kind (human, agent, system), display name, enabled/disabled, timestamps. Human login mapping managed by authentication library; agents use separately issued credentials. System actor not selectable by ordinary user. No shared agent-human credential.
- **ServiceCredential:** principal ID, label, hashed secret, revocation/expiry metadata, timestamps. Raw value displayed only at creation if applicable.
- **App role:** Admin/User for humans; service identity can receive explicitly configured capabilities. No implicit private-project read from app administration.
- **RoleDefinition:** stable ID, name, set of supported permission keys, scope kinds (application or project/product when applicable). Default definitions and admin-created definitions.
- **RoleAssignment:** principal ID, role ID, scope type/ID, grantor/date. Uniqueness to prevent duplicates; scope and definition must match. Project grant covers descendants; default deny. Explicit product assignment capability may be added when needed, but no requirement to ship a full product-role editor initially. No explicit deny system.
- Project creation creates owner grant through authorised orchestration transaction. Audit membership changes. Never trust target scope from input without resolution; removing access must take effect on subsequent requests including jobs.

## Projects

- **Project:** ID, title, optional description, optional uploaded image asset reference, workflow stage, status timestamps, globally sortable rank, optional monetary budget/currency, optional postponement/blocker note, archive marker/time; creator/time. Immutable ID despite title or workflow changes.
- **Workflow:** initially fixed default stage keys inbox/backlog/researching/decided/ready/purchased. Label flexibility later; do not model product statuses as workflow columns.
- Rank belongs only to projects; board/list same ordered active sequence. New capture appended by default. Archive/finish exclude from active list, preserve rank/history; on reopening, restore position if possible. Reordering an authorised target preserves relative order of unaffected records including hidden ones. Use transaction/conflict strategy and stable ordering, no duplicated rank among active items. No module-level "sync rank" with products.
- Project has zero or more products. Product creation is in products module; a project update does not cascade domain changes, even when completed. Explicit cross-module actions may offer to pause monitors.

## Products

- **Product/Candidate:** ID, project ID, name, brand/model/variant identifiers when known (e.g. MPN/GTIN), description, uploaded image asset reference, optional external image URL, status candidate/shortlisted/selected/rejected, optional informational target price + currency, origin (human/agent), suggested flag/state if applicable, timestamps. Brand/GTIN used to corroborate listing match, not required for capture. Project-scoped; no grand canonical catalogue in MVP.
- **SpecificationClaim:** product ID, field ID, value text, optional unit, optional note, optional source record, entered by, timestamps. Unknown is not zero. Multiple claims for the same product/field are allowed; conflicting claims are shown separately and no claim silently overwrites another. An archived claim remains in history. Implemented in `research.specification` with `research.spec_field` for original labels and `research.source` for evidence.
- **SpecField/FieldEquivalence:** project-scoped free-text field labels. Labels can be manually linked into a comparison group (`research.spec_equivalence`) and unlinked again; original labels remain on claims.
- **FieldEquivalence:** project-scoped comparison row label, refs to equivalent spec field identities (e.g. Screen diagonal vs Display size). Manual link/unlink makes shared row, preserves original facts and sources; optional agent suggestions. Don't auto-equate unrelated same-name fields without evidence. Avoid forced category templates. No logical link to MoSCoW requirements.
- Candidate selection and purchase fulfilment are distinct. A project may contain multiple selected products and multiple purchase records. Purchased fact must not be inferred solely from selected status.
- Product status changes record optional reason/history. A rejected product remains readable and comparable; suggested product can be accepted/dismissed without deleting its research.

## Research

- **Requirement:** project ID, free-text description/optional expectation, MoSCoW bucket, order, creator/time; retain stable ID and edit history. Won't = normally excluded scope, not automatic prohibition.
- **Qualification:** requirement ID + candidate product ID (same project), assessment status met/partial/not_met/unknown, optional note/evidence, assessed by/time, relevant requirement revision. Human assessment is authoritative. When wording materially changes, mark old assessment stale or explicitly requiring review, not silently rewrite. A new assessment may be proposed by agent in separate proposal record.
- **Review/Evidence:** product/project scope, title, summary, source record (link/title/publisher/retrievedAt), observations, limitations, creator/time, archive state. Implemented in `research.review` with `research.source`; reviews retain history and can be archived, not silently overwritten. Sources accompany factual claims; preserve contradictory evidence. Avoid copying full external reviews unnecessarily.
- **ResearchFinding/Proposal:** project/product scope, kind (candidate suggestion, requirement qualification suggestion, new review, reconsideration), rationale, supporting references, actor/run, state pending/accepted/dismissed if actionable. User acceptance creates a normal permitted domain change; routine factual imports can be written directly with provenance.
- Requirements comparison builds rows from requirements and current qualifications; specification comparison reads products claims and equivalence groups. Neither emits a numeric rank. Known not_met on Must flags conflict; unknown/partial/stale must flag uncertainty. Do not automatically reject/select.

Evidence/source records may be lightweight per-module child tables or validated value objects with URI, title, date, extraction context, optional snippet/attachment ref and actor. Central storage service only if actual need; ownership remains with referencing domain.

## Offers

- **Retailer/Offer:** retailer/seller label, URL, product ID, expected exact variant/condition, currency, shipping policy if known; monitor enabled, interval, next due/last check. Multiple offers per candidate; avoid conflating marketplace sellers or variant pages. URL not globally unique.
- **ExtractionRule:** offer ID (or reusable retailer template later), method structured data / CSS / XPath / rendered page, declarative locator parameters, context checks, version, configured/validated by, evidence/validation dates, active flag. Only supported parser and selector operations, never arbitrary code. Preserve previous known rule on repair failure.
- **PriceObservation:** offer ID, observed UTC timestamp, exact amount + currency, optional shipping amount/currency, condition/stock state (unknown distinct from unavailable), status pending/accepted/rejected or corrected, method, rule version, evidence, actor/run, verification reference. No valid extraction = no numeric price observation; separate failure/check record. Do not overwrite history. Corrections can supersede an earlier observation with traceable reason.
- **Check/VerificationRun:** offer ID, reason scheduled/initial/failure/anomaly/periodic/manual, status/times, outcome, error class/redacted detail, rule version, proposed observation/rule/evidence, source actor. Automation module owns common job lifecycle IDs; offers owns domain result and validity.
- Price baseline = last accepted comparable observed product amount for same offer, currency, condition, variant and price basis; shipping separate. Normal validated extraction may be accepted; independent verification is additionally required when threshold/periodic/failure applies. Pending/rejected observation not baseline; after acceptance advance. Use exact arithmetic for decline ≥30% or increase ≥5%. First validated check establishes baseline; manual value can guide setup, not prove a listing's price forever. Distinguish stale accepted price from fresh verified observation.
- Offer history graph uses accepted observations and gaps; pending may display as flagged secondary data, not trusted price. Failed check is never zero/out-of-stock. Lowest price must be labelled and only combine comparable currency/condition/listing basis; stock and age visible.

## Purchases

- **WishlistIntent:** project ID, visibility via project role, membership/notes, exact product/alternatives acceptable/still deciding, optional intended product refs validated in same project. View existing records and offer summary; no duplicate product rows. Do not expose unshared records by URL or board search.
- **PurchaseRecord:** project/product ID, optional offer ID, quantity (default 1), acquired date, optional exact amount/currency/retailer, actor, optional note; active/corrected/voided state with history. Both references must belong to same project. Record and correct/void without removing old facts. Support physical store purchases with no offer.
- Project completion and monitor pausing are separate explicitly authorised use cases; purchase is evidence, not implicit lifecycle trigger. Product already purchased can still be considered or tracked later if deliberately configured.

## Activity and automation

- **AuditEvent:** immutable event ID, event type, scope project/product, target ID/type, actor ID and display identity snapshot if needed, initiator ID (nullable), UTC time, optional previous/new values, reason/comment ref, run/correlation ID, evidence/source refs. Omit secrets and avoid giant payloads.
- **Comment** + **Revision:** scope, author, Markdown text, creation time, edits/tombstone if supported, optional event reference. Access sticks to project/product scope. Include revisions on edit. No need threaded comments or @mentions.
- **AutomationRun/Job:** job type, scope, initiator, service/agent actor, idempotency key, created/due/attempt times, state, retry count, redacted failure, linked result refs. Durable queue implementation chosen by architecture. Job state cannot imply a domain success; owner module validates and commits its result. Protect credentials/provider settings separately.
- Not everything needs an audit row per pixel or no-op; every material mutation and domain result needs accountable history. Activity UI groups by run. Job polling/failure details may be retained with sensible configurable log/evidence limits, but never silently remove accepted price or decision history.

## Schema evolution

Document owned tables, constraints and indexes when implementing each module. Foreign key references are allowed with restrict/explicit cleanup across owners; no cross-module triggers or destructive cascades. Migration down/rollback policy must not destroy user data. Provide migration and boundary integration tests. Future product-level permissions, reusable catalogue, richer notification and collaboration features are extensions, not reasons to build their schemas now.

## Media

- **MediaAsset:** ID, storage key, content type, byte size, original name, uploader, created time. The file bytes are stored outside PostgreSQL under `UPLOAD_DIR`; the named Compose volume persists them.
- Uploaded images are limited to PNG, JPEG and WebP and 5 MB, verified by file signature. Projects and products reference an asset by ID. Serving goes through membership-checked routes (`/api/v1/projects/[projectId]/image` and the product equivalent); a newly uploaded asset can be previewed only by its uploader until attached.
- Images are not resized or rewritten. Replacing or removing a reference can leave an orphan asset/file; deletion/cleanup is not part of the current increment.
