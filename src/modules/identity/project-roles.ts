import { asc, eq } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import { AppError } from "@/shared/errors";
import { projectRole } from "./schema";
import {
  DEFAULT_ROLE_PERMISSIONS,
  PROJECT_ROLES,
  isPermission,
  type Permission,
  type ProjectRole,
} from "./roles";

export interface ProjectRoleDefinitionDto {
  role: ProjectRole;
  permissions: Permission[];
  updatedAt: Date;
}

function toDefinition(row: typeof projectRole.$inferSelect): ProjectRoleDefinitionDto {
  return { role: row.role, permissions: row.permissions, updatedAt: row.updatedAt };
}

export async function listProjectRoleDefinitions(
  executor: DatabaseExecutor,
): Promise<ProjectRoleDefinitionDto[]> {
  const rows = await executor
    .select()
    .from(projectRole)
    .orderBy(asc(projectRole.role));
  const byRole = new Map(rows.map((row) => [row.role, row]));
  return PROJECT_ROLES.map((role) => {
    const row = byRole.get(role);
    return row
      ? toDefinition(row)
      : { role, permissions: [...DEFAULT_ROLE_PERMISSIONS[role]], updatedAt: new Date(0) };
  });
}

export async function getProjectRolePermissions(
  executor: DatabaseExecutor,
  role: ProjectRole,
): Promise<readonly Permission[]> {
  const [row] = await executor
    .select()
    .from(projectRole)
    .where(eq(projectRole.role, role))
    .limit(1);
  return row ? row.permissions : DEFAULT_ROLE_PERMISSIONS[role];
}

export async function updateProjectRolePermissions(
  executor: DatabaseExecutor,
  role: string,
  permissions: string[],
  updatedBy: string,
): Promise<ProjectRoleDefinitionDto> {
  if (!PROJECT_ROLES.includes(role as ProjectRole)) {
    throw new AppError("not_found", "Role not found");
  }
  if (role === "owner") {
    throw new AppError("invalid_state", "The owner role keeps full project control");
  }
  const unique = [...new Set(permissions)];
  if (unique.some((permission) => !isPermission(permission))) {
    throw new AppError("validation", "Unknown permission");
  }
  const [updated] = await executor
    .insert(projectRole)
    .values({
      role: role as ProjectRole,
      permissions: unique as Permission[],
      updatedBy,
    })
    .onConflictDoUpdate({
      target: projectRole.role,
      set: { permissions: unique as Permission[], updatedBy, updatedAt: new Date() },
    })
    .returning();
  if (!updated) throw new AppError("not_found", "Role not found");
  return toDefinition(updated);
}
