# Keurio — Starting specification review

Status: product/architecture review before implementation (not a code review or test report). Based on the user's discovery conversation and decision to start from a clean codebase. No additional discovery or external research is required for the initial build plan.

## Product-owner perspective

The concept is coherent: a purchase-management system is more useful than isolated wishlist, price tracker and generic research notes. The important tools fit together because they share purchasing intent, not because they all require the same interaction.

| Finding | Disposition |
|---|---|
| Capture friction is the biggest threat to ongoing use. | Keep one-step title/URL capture and optional details. Do not force MoSCoW or candidate creation for a simple wish. |
| Kanban is useful when it reflects intent; workflow and spending priority differ. | Keep global manual order plus workflow status; no Scrum machinery or automated sorting. |
| Scoring MoSCoW would oversimplify subjective tradeoffs and encourage data entry. | Explicitly excluded. Side-by-side specifications and qualification only, with Must conflict flags. |
| Exhaustive automatic enrichment risks noisy suggestions. | Source-backed factual imports; separate actionable proposals, routine findings grouped. Manual field linking allowed. |
| Partner purchase workflow is real V1 functionality, not a demo. | Authenticated project roles, wishlist as view, purchase registration and correction. Guest/public sharing deferred. |
| Recording decisions through comments covers the need without another management subsystem. | Audit + optional reasons, basic Markdown, history; no mandatory explanation for every change. |
| Funds and priorities do not require financial management. | Informational budget/target and optional waiting reason; financial features deferred. |
| Trying to solve every market and retailer upfront will delay feedback. | MVP supports generic extraction plus manual fallbacks, verifies representative sites, improves from usage. |

Acceptable MVP: capture, prioritise, compare, record and fulfil purchases with partner; real multi-retailer price history and scoped external agent contribution. Ship household pilot at M1, improve each slice, complete automation before claiming full core MVP. User feedback, not decorative metrics or extra features, drives next changes.

## Architect perspective

The largest engineering risk is coupling between distinct modules combined with untrusted browser/agent integrations. This is more important than selecting every UI detail upfront.

- **Clean sheet:** no Kapo code or schema input; standard frameworks. Prior recommendation to reuse Kapo's SQLite/auth code is superseded. Standalone app can communicate with Kapo later via APIs.
- **Modules as real boundaries:** projects own intent/workflow, products own candidate/specs, research owns qualification, offers own price acceptance and purchase monitoring, purchases own acquisition. Application use cases explicitly compose changes, with mechanical import checks, owned repositories, narrow interfaces and regression tests. Don't introduce microservices merely to enforce boundaries.
- **PostgreSQL and worker:** one DB, one codebase, independent job process. Durable queue/retry/dedupe rather than relying solely on ephemeral timers. Avoid adding Redis/other infrastructure prematurely.
- **Role model:** app admin/user plus project grants and separately authenticated agents. Admin not implicit reader. Configurable roles over a fixed permission vocabulary are useful for agent least privilege. Detailed product-level editing, deny overrides, temporary grants and policy DSL deferred; project permissions inherit to products. Audit role changes.
- **Integrity of agent actions:** AI assistance should produce evidence and proposals/configuration, not executable scripts or privileged data writes. Validation in owner module; exact price comparison and history; manual recovery. Browser/agent security constraints belong to MVP, not future polish.
- **Decision change conflict:** an incomplete or contradictory requirement qualification flags a concern, not forced rejection; changing a requirement makes prior assessment reviewable rather than modifying facts. This preserves the user's thinking.
- **Fulfilment ambiguity:** a project may have one or multiple intended products. Suggested default is multiple selections, individual purchase records, explicit project completion and optional monitor pause. Keeps module boundaries clear and handles a group of paints without a separate shopping-cart schema.
- **Threshold interpretation:** prior accepted comparable offer price, exact inclusive thresholds (30% decrease, 5% increase), plus periodic 30-day checks/failures. A suspicious change is awaiting verification, not invalid just for being large. Accepted observations vs attempts separated; no fabricated numbers.
- **Provenance:** save source/date/actor, not a giant central knowledge graph. Preserve conflicts and manual corrections. Separate qualification suggestions from accepted assessments.

## Assumptions made for this starting pack

1. Next.js/React/TypeScript + PostgreSQL is the baseline; selected ORM, auth, queue and UI libraries are engineering defaults to validate at bootstrap, not user-established choices or completed integrations. If a concrete incompatibility arises, record and resolve it once.
2. Desktop-first responsive UI with usable phone capture and wishlist; default EUR, UTC storage/configurable display timezone; local authenticated household accounts. No assumed external provider deployment or model capabilities.
3. Single household-wide active project order with filtered access; default fixed workflow statuses, human-adjustable priority. No multiple boards/tenants beyond what MVP requires.
4. Human and agent identities use the same permission vocabulary with separate credentials. Human approval required for decision changes.
5. Scope product-level permission UI, full gift workflow, public/guest access, elaborate notifications and integrations as future feedback items rather than unresolved blockers.
6. No repository was created or modified by this specification. No framework implementation, live retailer extraction, AI quality, security or deployment was tested; this is a plan.

Remaining uncertainties: retailer coverage and failure recovery, effectiveness/cost of configured model endpoint, exact UI form and role granularity after real use. Early technical spike and household feedback are cheaper and more valuable than more conceptual questions. None prevents starting the implementation.
