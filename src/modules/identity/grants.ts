import { and, asc, count, eq, isNull } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import { AppError } from "@/shared/errors";
import type { PrincipalKind } from "@/shared/actor";
import type { ProjectRole } from "./roles";
import { isProjectRole } from "./roles";
import { principal, projectGrant, user } from "./schema";

export interface ProjectGrantDto {
  id: string;
  projectId: string;
  principalId: string;
  principalKind: PrincipalKind;
  principalName: string;
  email: string | null;
  role: ProjectRole;
  grantedBy: string;
  createdAt: Date;
}

export async function getProjectRole(
  executor: DatabaseExecutor,
  projectId: string,
  principalId: string,
): Promise<ProjectRole | null> {
  const [grant] = await executor
    .select({ role: projectGrant.role })
    .from(projectGrant)
    .where(and(eq(projectGrant.projectId, projectId), eq(projectGrant.principalId, principalId)))
    .limit(1);
  return grant?.role ?? null;
}

export async function listProjectGrants(
  executor: DatabaseExecutor,
  projectId: string,
): Promise<ProjectGrantDto[]> {
  const rows = await executor
    .select({
      id: projectGrant.id,
      projectId: projectGrant.projectId,
      principalId: projectGrant.principalId,
      principalKind: principal.kind,
      principalName: principal.displayName,
      email: user.email,
      role: projectGrant.role,
      grantedBy: projectGrant.grantedBy,
      createdAt: projectGrant.createdAt,
    })
    .from(projectGrant)
    .innerJoin(principal, eq(principal.id, projectGrant.principalId))
    .leftJoin(user, eq(user.id, projectGrant.principalId))
    .where(eq(projectGrant.projectId, projectId))
    .orderBy(asc(projectGrant.createdAt));
  return rows;
}

export async function listGrantsForPrincipal(
  executor: DatabaseExecutor,
  principalId: string,
): Promise<Array<{ projectId: string; role: ProjectRole }>> {
  return executor
    .select({ projectId: projectGrant.projectId, role: projectGrant.role })
    .from(projectGrant)
    .where(eq(projectGrant.principalId, principalId));
}

export async function grantProjectRole(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    principalId: string;
    role: string;
    grantedBy: string;
  },
): Promise<void> {
  if (!isProjectRole(input.role)) {
    throw new AppError("validation", "Unknown project role");
  }

  const [target] = await executor
    .select({ kind: principal.kind, disabledAt: user.disabledAt })
    .from(principal)
    .leftJoin(user, eq(user.id, principal.id))
    .where(eq(principal.id, input.principalId))
    .limit(1);
  if (!target) throw new AppError("not_found", "Account not found");
  if (target.disabledAt) throw new AppError("invalid_state", "That account is disabled");

  await executor
    .insert(projectGrant)
    .values({
      id: crypto.randomUUID(),
      projectId: input.projectId,
      principalId: input.principalId,
      role: input.role,
      grantedBy: input.grantedBy,
    })
    .onConflictDoUpdate({
      target: [projectGrant.projectId, projectGrant.principalId],
      set: { role: input.role, grantedBy: input.grantedBy },
    });
}

export async function revokeProjectRole(
  executor: DatabaseExecutor,
  projectId: string,
  principalId: string,
): Promise<void> {
  await executor
    .delete(projectGrant)
    .where(and(eq(projectGrant.projectId, projectId), eq(projectGrant.principalId, principalId)));
}

export async function countProjectOwners(
  executor: DatabaseExecutor,
  projectId: string,
): Promise<number> {
  const [row] = await executor
    .select({ count: count() })
    .from(projectGrant)
    .where(and(eq(projectGrant.projectId, projectId), eq(projectGrant.role, "owner")));
  return row?.count ?? 0;
}

export async function listProjectRolePrincipalIds(
  executor: DatabaseExecutor,
  projectId: string,
  role: ProjectRole,
): Promise<string[]> {
  const rows = await executor
    .select({ principalId: projectGrant.principalId })
    .from(projectGrant)
    .where(and(eq(projectGrant.projectId, projectId), eq(projectGrant.role, role)));
  return rows.map((row) => row.principalId);
}

export async function listEnabledUsers(executor: DatabaseExecutor, excludeIds: string[] = []) {
  const rows = await executor
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    })
    .from(user)
    .where(isNull(user.disabledAt))
    .orderBy(asc(user.name));
  const excluded = new Set(excludeIds);
  return rows.filter((row) => !excluded.has(row.id));
}
