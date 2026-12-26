# M2 research proposals and attention inbox — 26 December 2026

Status: accepted for the M2 increment.

## Decision

- Proposals are persisted in `research.proposal` with kind `candidate`,
  `qualification` or `finding`, a validated JSON payload, optional source,
  original creator, status `pending`, `accepted` or `dismissed`, review metadata
  and the resulting entity reference.
- Agent tokens and human contributors may submit proposals with
  `research.contribute`. Only a human with `research.review` may accept or
  dismiss through the app; the agent API exposes submission but no review
  endpoint. Acceptance performs the same validated application operations as
  direct edits: candidate→product, qualification→qualification assessment and
  finding→review. Dismissal performs no domain change.
- The reviewer becomes the actor of the resulting qualification/review/product.
  The proposal retains the originating agent as author, rationale and source, so
  the suggestion and the human decision remain distinguishable.
- Qualification proposals store the requirement revision at submission. If the
  requirement changes before review, the proposal is marked stale, shown in
  attention, and cannot be accepted; it must be dismissed or resubmitted.
- The attention inbox is derived from project data rather than a separate
  notification table. It lists pending proposals, Must conflicts, unresolved
  Must assessments, stale qualifications, stale proposals, conflicting claims
  per product/field and links back to the relevant project entities. This keeps
  attention correct when requirements, qualifications or claims change.
- Proposal submission, acceptance and dismissal are audited and appear in
  project activity. Accepted proposals retain a link to the resulting product,
  review or qualification.
