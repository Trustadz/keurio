# M2 agent identities, tokens and bearer research API — 26 December 2026

Status: accepted for the M2 increment.

## Decision

- Agent identities are `identity.principal` rows of kind `agent` with a display
  name. They have no app role and cannot receive app-admin authority.
- Each agent token is a random `keari_agent_…` secret shown once and stored only
  as a SHA-256 hash. The record owns a fixed permission-scope collection,
  creator, creation time, revocation time and last-used time. Tokens can be
  revoked; revoked tokens fail authentication immediately.
- Project access is granted through the existing project-grant role. Effective
  project permissions are the intersection of that role's permissions and the
  token scopes. This lets an owner share a project with an agent while an admin
  narrows what that agent may do.
- The agent API is a separate bearer-authenticated namespace under
  `/api/agent/v1`. It exposes accessible project/context reads and adding
  products, sourced specification claims and reviews. It does not expose admin
  APIs, requirement or qualification mutation, product selection, workflow,
  priority, archive or access changes. Agent tokens are not accepted by the
  human cookie-authenticated `/api/v1` surface.
- Agent actions carry actor kind `agent` and name in the existing audit trail
  and activity feed. Token creation and revocation are audited without logging
  the secret.
- Project sharing lists enabled human users and agent identities. App admins
  still do not gain project access implicitly.
- Configurable project-role permission collections, research proposals and the
  attention inbox, and MCP tools remain subsequent M2 work. The agent API's
  included product/spec/review writes are the current bounded read/write slice;
  proposal submission will use the same application use cases.
