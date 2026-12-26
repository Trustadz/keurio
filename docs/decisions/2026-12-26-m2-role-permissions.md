# M2 configurable project-role permission collections — 26 December 2026

Status: accepted for the M2 increment.

## Decision

- The six fixed project roles remain the stable grant IDs. Their permission
  collections are stored in `identity.project_role` and seeded by migration
  `0013` with the previous defaults.
- Permission checks read the stored collection rather than the code default.
  The same check applies to humans and agents; agent effective permission is
  the configured role collection intersected with token scopes.
- App administrators can edit the Contributor, Researcher, Price Monitor,
  Purchase Manager and Viewer collections. The Owner role is immutable and
  keeps full project control, including sharing, so a project cannot be made
  unmanageable through role editing.
- Changing a role collection applies immediately to every existing grant of
  that role. Project owners still manage individual grants; app admins still
  have no project access. Role changes are audited with previous/new
  permissions.
- The settings UI is `/settings/roles`; the API is `/api/v1/settings/roles` and
  `/api/v1/settings/roles/{role}`. The permission labels are shared with the
  agent token scope picker.
- Custom additional roles, labels and per-project role definitions are deferred;
  the current role IDs are fixed by the product defaults.
