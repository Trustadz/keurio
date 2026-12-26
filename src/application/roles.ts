import { db } from "@/platform/db";
import { recordAuditEvent } from "@/modules/activity/public";
import {
  isProjectRole,
  listProjectRoleDefinitions,
  updateProjectRolePermissions,
  type ProjectRoleDefinitionDto,
} from "@/modules/identity/public";
import { AppError } from "@/shared/errors";
import {
  actorRef,
  requireAppAdmin,
  type ApplicationActor,
} from "./actor";

export async function listRoles(actor: ApplicationActor): Promise<ProjectRoleDefinitionDto[]> {
  requireAppAdmin(actor);
  return listProjectRoleDefinitions(db);
}

export async function updateRolePermissions(
  actor: ApplicationActor,
  role: string,
  permissions: string[],
): Promise<ProjectRoleDefinitionDto> {
  requireAppAdmin(actor);
  if (!isProjectRole(role)) throw new AppError("not_found", "Role not found");
  return db.transaction(async (tx) => {
    const before = (await listProjectRoleDefinitions(tx)).find((item) => item.role === role);
    const updated = await updateProjectRolePermissions(tx, role, permissions, actor.id);
    await recordAuditEvent(tx, {
      eventType: "role.permissions_updated",
      scopeType: "system",
      targetType: "role",
      targetId: role,
      actor: actorRef(actor),
      previousValues: { role, permissions: before?.permissions ?? [] },
      newValues: { role, permissions: updated.permissions },
    });
    return updated;
  });
}
