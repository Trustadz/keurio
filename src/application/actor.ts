import type { DatabaseExecutor } from "@/platform/db";
import {
  type AppRole,
  type Permission,
  type ProjectRole,
  type UserDto,
  getProjectRole,
  getProjectRolePermissions,
  SYSTEM_ACTOR,
} from "@/modules/identity/public";
import type { ActorRef } from "@/shared/actor";
import { AppError } from "@/shared/errors";
import { type Money, parseMoneyInput } from "@/shared/money";

export interface ApplicationActor extends ActorRef {
  appRole: AppRole;
  scopes?: readonly Permission[];
}

export function actorFromUser(user: UserDto): ApplicationActor {
  return {
    id: user.id,
    kind: "human",
    displayName: user.name,
    appRole: user.role,
  };
}

export function actorFromAgent(input: { id: string; displayName: string }, scopes: readonly Permission[]): ApplicationActor {
  return {
    id: input.id,
    kind: "agent",
    displayName: input.displayName,
    appRole: "user",
    scopes,
  };
}

export function systemActor(): ApplicationActor {
  return {
    id: SYSTEM_ACTOR.id,
    kind: "system",
    displayName: SYSTEM_ACTOR.displayName,
    appRole: "admin",
  };
}

export function actorRef(actor: ApplicationActor): ActorRef {
  return { id: actor.id, kind: actor.kind, displayName: actor.displayName };
}

export function requireAppAdmin(actor: ApplicationActor): void {
  if (actor.kind === "agent") {
    throw new AppError("forbidden", "Administrator access is required");
  }
  if (actor.kind !== "system" && actor.appRole !== "admin") {
    throw new AppError("forbidden", "Administrator access is required");
  }
}

export function requireSelfOrAdmin(actor: ApplicationActor, userId: string): void {
  if (actor.id === userId) return;
  requireAppAdmin(actor);
}

export async function requireProjectPermission(
  executor: DatabaseExecutor,
  actor: ApplicationActor,
  projectId: string,
  permission: Permission,
): Promise<ProjectRole> {
  const role = await getProjectRole(executor, projectId, actor.id);
  if (!role) throw new AppError("not_found", "Project not found");
  const rolePermissions = await getProjectRolePermissions(executor, role);
  if (!rolePermissions.includes(permission) || (actor.scopes && !actor.scopes.includes(permission))) {
    throw new AppError("forbidden", "You do not have permission to do that in this project");
  }
  return role;
}

export function permissionsFor(
  rolePermissions: readonly Permission[],
  scopes?: readonly Permission[],
): Record<Permission, boolean> {
  const allowed = (permission: Permission) =>
    rolePermissions.includes(permission) && (!scopes || scopes.includes(permission));
  return {
    "project.read": allowed("project.read"),
    "project.edit": allowed("project.edit"),
    "project.priority": allowed("project.priority"),
    "project.workflow": allowed("project.workflow"),
    "project.archive": allowed("project.archive"),
    "project.access": allowed("project.access"),
    "product.read": allowed("product.read"),
    "product.manage": allowed("product.manage"),
    "product.select": allowed("product.select"),
    "requirement.read": allowed("requirement.read"),
    "requirement.write": allowed("requirement.write"),
    "qualification.write": allowed("qualification.write"),
    "research.contribute": allowed("research.contribute"),
    "research.review": allowed("research.review"),
    "offer.read": allowed("offer.read"),
    "offer.manage": allowed("offer.manage"),
    "offer.monitor": allowed("offer.monitor"),
    "purchase.record": allowed("purchase.record"),
    "purchase.correct": allowed("purchase.correct"),
    "wishlist.manage": allowed("wishlist.manage"),
    "activity.read": allowed("activity.read"),
    "activity.comment": allowed("activity.comment"),
  };
}

export function parseOptionalMoney(
  amount: string | null | undefined,
  currency: string | null | undefined,
  defaultCurrency: string,
): Money | null {
  const amountText = (amount ?? "").trim();
  if (!amountText) return null;
  const currencyCode = (currency ?? "").trim() || defaultCurrency;
  const money = parseMoneyInput(amountText, currencyCode);
  if (!money) throw new AppError("validation", "Enter a valid amount for the selected currency");
  return money;
}
