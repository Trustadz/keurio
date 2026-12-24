# Keurio — Product definition

**Status:** MVP foundation · 2026-12-24  
**Working name:** Keurio  
**Product owner:** household operator / user  
**Audience:** product owner, designers and AI coding agents

This document describes what the product must achieve, not a fully specified final product. Confirmed principles are binding; proposed defaults can be refined during implementation and user testing. Technical boundaries and stack are in [architecture.md](docs/architecture.md). Do not infer additional requirements from unrelated software.

## 1. Purpose

Keurio is a self-hosted web application for managing purchasing intentions over time. It combines product research, a prioritised purchase board, shared wishlists, price history and decision context. Its primary users are a household owner and partner, with separately identifiable AI agents as contributors.

The problem is not a shortage of product listings. It is the effort of remembering what matters, comparing products, tracking changing market conditions, and coordinating purchases without repeating research or maintaining spreadsheets.

Success means users spend more time comparing and deciding, less time typing and maintaining monitoring rules. The product must work for a €4 paint bottle just as naturally as for a television requiring weeks of research.

Keurio is a standalone product. It may communicate with other household apps, including Kapo, through APIs in future. It is built from a clean repository using established frameworks, **not forked from or dependent on Kapo**.

## 2. Product principles

1. **User judgement is authoritative.** AI contributes information and reasoning; it does not decide which product must be purchased or automatically prioritise projects.
2. **Progressive complexity.** A title or URL is sufficient to capture something. Requirements, comparisons, monitoring and detailed research are optional.
3. **Automation should lower maintenance.** Prefer source-backed enrichment and reusable deterministic extraction. Use AI when interpretation, configuration, verification or recovery is needed.
4. **Preserve context.** Research, rejection reasons, previous values and purchase history remain available and attributable.
5. **Explicit boundaries.** Projects, products, research, offers and purchases have distinct behaviour. Changes in one do not silently mutate another.
6. **Practical household utility over platform ambition.** Build a usable, deployable MVP, invite feedback from actual users, and refine it. Avoid speculative features.

## 3. Concepts

| Concept | Meaning |
|---|---|
| Purchase project | A specific purchasing intention, such as a new living-room TV. Contains zero or more product candidates; owns workflow and global priority. |
| Product | A specific model or variant considered within a project. Has its own facts, research, selection status and retailer offers. |
| Requirement | A project-scoped user-authored preference, grouped by MoSCoW. May be measurable or qualitative. |
| Qualification | A product's assessment against one requirement, with an optional note. The user controls it. |
| Specification | A factual claim about a specific product. May stand alone, with sources and uncertainty; it need not correspond to a requirement. |
| Offer | A specific retailer/seller listing for a particular product variant and condition. |
| Price observation | A dated measurement of an offer, separate from the current product price and from check failures. |
| Purchase | A record that an intended product was acquired, with optional purchase details. |
| Comment / activity | Historical context: what changed, who did it, when, and optionally why. |

Every board card represents a purchase project. Adding a product directly creates a project and its first product together. A simple project need not expose the extra hierarchy in the UI. A product can later be compared with alternatives without recreating the project.

V1 assumes a project-scoped product record, not a universal product catalogue. Separate purchases may reuse the same model name without requiring deduplication across projects. More than one product can be selected or recorded as bought within one project. This is a pragmatic default to cover sets of paints and similar cases without a basket/BOM model; completing the project is an explicit action, not an inference that one candidate was bought.

## 4. Core experience

### 4.1 Capture and portfolio

- Capture a project by title or a specific product by name or URL; incomplete data is allowed.
- Present a Kanban board and an ordered list of the same projects.
- Default workflow: Inbox → Backlog → Researching → Decided → Ready to buy → Purchased. Users can skip or reverse stages. Abandoned projects are archived, not silently deleted.
- Maintain one global purchase-priority order for active projects in the household. Within active columns, cards are sorted by that same order. Purchased projects remain accessible in the Purchased column/history, outside the active priority list. Moving a card between statuses must not reprioritise it. Reordering is a separate action.
- A project may hold a budget, and each product may optionally have a target price/currency reflecting when it becomes attractive. A project may also hold notes about blockers (e.g. waiting for funds), and shopping intent. Keep these independent from workflow and monitoring. No bank integrations, financial accounting or automatic spending allocation.
- Do not require Scrum ceremonies, sprint administration, work estimates or WIP rules.

### 4.2 Product research

- Create, edit and retain candidates. Proposed statuses: Candidate, Shortlisted, Selected and Rejected. Selected means intended purchase; recording the purchase is separate. Users may reconsider previously rejected products.
- Allow product enrichment through an AI research agent: identity, images if available, specifications, reviews, independent evidence and offers. The resulting data must carry source URLs and evidence/date where available. Imported factual claims must not silently overwrite contradictory facts or user corrections.
- Keep specifications flexible; allow free-form values, with optional units and source references. If the same field appears under different names, allow a user to link them as comparable fields. Initial duplicates are acceptable; don't demand a product-category ontology or manual mapping before comparing.
- Have a simple project-level MoSCoW list: Must, Should, Could, Won't. Requirements are text with optional expected values, not rules in a formal expression language. Two Shoulds do not imply equal weighting.
- A user can qualify any product against any requirement directly in a comparison table (Met, Partial, Not met, Unknown/not assessed), add notes and accept or decline AI suggestions. If a Must is assessed Not met, flag a conflict. Partial/Unknown on a Must is an unresolved assessment, not a known failure. A conflict does not automatically remove, reject or block selection. Won't means out of scope unless the user explicitly writes a concern; no automated penalty.
- Provide distinct specification and requirement comparison views, selecting candidates to show (including rejected products). Facts are shown side by side, with unknown values visible and optional show-differences/field filtering. No numerical suitability scores or automatic product ranking; users can choose preferred or selected products. AI may provide reasoned recommendations in a comment/finding.

### 4.3 Offers, monitoring and verification

- Add multiple offers per product by URL, agent discovery or manual observation. Verify identity, model/variant, seller, condition, currency and availability before drawing comparisons. Shipping is separate; don't compare incomparable prices as though they are equivalent.
- Monitor known offers on a schedule when enabled, independent of workflow. Default conventional extraction is daily; monitoring can be paused per offer/product and configured. Preserve history on archive or completion.
- Prefer machine-readable metadata or a saved CSS/XPath locator; render in an isolated browser when necessary. AI can establish or repair a reusable declarative locator, using an optional reference price and screenshots/evidence if helpful. Validate the rule with fresh page loads and context checks before use; no arbitrary AI-generated scripts.
- AI is optional. When an extractor fails, produces suspicious output or reaches its verification deadline, request independent agentic verification through a configured integration. If unavailable, flag for review or manual observation. Do not invent a price or treat failure as out of stock.
- Verification defaults: decrease **at least 30%**, increase **at least 5%** compared with the last accepted comparable price for the same offer; also check on extraction failure, identity mismatch, ambiguity and every **30 days**. Configurable defaults, not user score rules. A pending observation remains distinct from accepted history until validated. The baseline advances only after acceptance. Avoid repeat requests for the same unresolved change.
- Show accepted price trend across offers, last seen/accepted price and time, stock and verification/failure state. A real large sale should be preserved after verification, not discarded.
- Provide an in-app attention surface for target price crossings, meaningful findings and persistent failures. Notification preference tuning can evolve based on use. Never buy automatically.

### 4.4 Wishlist and fulfilment

- Wishlist is a filtered/shared presentation of projects and intended/preferred products, not a duplicate product database. Membership is independent of status, rank and monitoring. Support exact product / alternatives acceptable / still deciding, with optional notes.
- All access requires login, including direct routes, images/files and APIs carrying private data. V1 is a household, not a public wishlist service. Partner can see shared projects and record purchases through a project role.
- A purchase record may include actual price, currency, seller, quantity and date, plus optional reason. Allow correcting or voiding it with history. Marking one product as bought must not automatically complete a project that may contain several intended products.
- Offer an explicit complete-project action and optional pause-monitoring action as part of purchase registration. Users can confirm both in one clear flow; the system should not silently complete projects or stop unrelated monitoring just because an entity status changes.

### 4.5 Comments, history and research attention

- Standalone comments on projects and products; optional comments/reasons attached to significant changes. Support basic Markdown: bold, italic, links, strikethrough, ordered and unordered lists. Toolbar/preview if helpful.
- Record actor, time, target, action, previous/new values (when applicable), optional reason, initiator and automation run/provenance where known. Preserve authentic history; comments can be edited with revisions. Do not prompt for every minor edit or routine price check.
- Prompt inline, but optionally, for selecting/rejecting and changing requirements; make reason available elsewhere without requiring a modal. Routine updates can be grouped, while original observations remain queryable. Agents should supply reasons for substantive changes and sources for factual claims.
- Distinguish actionable research proposals (new alternative, contradictory evidence, possible reconsideration) from routine enrichment. Provide an in-app research/attention inbox or equivalent filtered feed, not another task-management product. An agent should read earlier decisions so it does not repeatedly recommend rejected alternatives.

### 4.6 Accounts, access and external AI

- App roles: Admin (administration and settings) and User (normal use). App administration does not imply normal access to every private project. Admin is a trusted system operator, not a guarantee of secrecy against direct database access.
- Project roles are collections of permissions (default Owner, Contributor, Researcher, Price Monitor, Purchase Manager, Viewer). Admins can define additional roles. Humans and agents use the same permission mechanism. Project owners manage sharing; absence of grants means denial.
- Establish project-scoped role assignments and additive inheritance from a granted scope to its subordinate products. Product-level direct assignment is designed for, but full editing UI and exceptional deny/override policies are deferred in MVP. Application administration grants do not automatically cascade into private project data.
- Independent registered agent/service identities, separate from humans, authenticated using revocable credentials. Audit actual actor and initiator separately. No trusting a client-supplied agent identity. User chooses which operations agents may perform.
- REST API and MCP tools call the same validated operations and enforce the same access controls. External clients can do periodic or on-demand research; Keurio owns price-monitoring scheduling and may invoke a configurable AI/agent endpoint for extraction assistance. External research, model/provider choice and orchestration are pluggable. Normal manual workflows work without AI.
- Agents may populate sourced facts and offers (with appropriate permissions); new alternatives can be added as suggested candidates. They may propose assessments and recommendations, not silently change a user's qualification, requirements, project priority, selection or rejection decision. Human-authorised decisions remain explicit; model suggestions are not user approval.

## 5. MVP release and feedback

The first usable release should deliver the above coherent household workflow, with phased implementation and early usable checkpoints. The product does not require perfect extraction across all sites, complete specification coverage, or sophisticated agent tooling. Manual fallbacks are valid, and unresolved automation is visibly labelled.

Test the MVP with actual household scenarios: a single-link gift wishlist, a detailed TV decision with alternatives and Must conflict, a set of independently purchased paint products, a price drop/spike, agent-discovered alternatives, and partner purchase registration. Observe where capture or qualification takes too much effort, which comparisons assist decisions, whether alerts are helpful, and when manual monitoring intervention occurs. Gather feedback from the owner and partner; prioritise changes based on actual use.

Not in MVP: public/guest links, concealed gift-management workflow, elaborate multi-household tenancy, personal finance/bank integration, global product taxonomy, automatic scoring or purchasing, market/notification analytics platform, retailer-specific integration catalogue, general AI agent orchestrator, microservices. Optional basic in-app notification thresholds are enough.

## 6. Defaults, constraints and open decisions

- Desktop-first responsive web app; simple accessible UI; mobile capture and wishlist are useful from the first release. No native apps/offline editing promised.
- EUR is a suggested household default; store explicit currency with every price. No currency-conversion engine required.
- Budget and target price are informational, not access or gating policy.
- Provider choices, exact retailer coverage, detailed UI layouts, fields and notification thresholds can be adjusted as feedback arrives. No need to decide all now.
- Main unresolved feasibility: deterministic extraction across varied real listings and reliable agentic recovery; validate early. Do not mark the MVP as reliable until tested on representative retailers.
- See [roadmap.md](docs/roadmap.md) for milestones and acceptance scenarios, and [review.md](docs/review.md) for deliberate refinements and assumptions.
