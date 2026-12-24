import type { DatabaseExecutor } from "@/platform/db";
import {
  type AppRole,
  type Permission,
  type ProjectRole,
  type UserDto,
  getProjectRole,
  hasPermission,
  SYSTEM_ACTOR,
} from "@/modules/identity/public";
import type { ActorRef } from "@/shared/actor";
import { AppError } from "@/shared/errors";
import { type Money, parseMoneyInput } from "@/shared/money";

export interface ApplicationActor extends ActorRef {
  appRole: AppRole;
}

export function actorFromUser(user: UserDto): ApplicationActor {
  return {
    id: user.id,
    kind: "human",
    displayName: user.name,
    appRole: user.role,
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
  if (!hasPermission(role, permission)) {
    throw new AppError("forbidden", "You do not have permission to do that in this project");
  }
  return role;
}

export function permissionsFor(
  role: ProjectRole,
): Record<Permission, boolean> {
  return {
    "project.read": hasPermission(role, "project.read"),
    "project.edit": hasPermission(role, "project.edit"),
    "project.priority": hasPermission(role, "project.priority"),
    "project.workflow": hasPermission(role, "project.workflow"),
    "project.archive": hasPermission(role, "project.archive"),
    "project.access": hasPermission(role, "project.access"),
    "product.read": hasPermission(role, "product.read"),
    "product.manage": hasPermission(role, "product.manage"),
    "product.select": hasPermission(role, "product.select"),
    "requirement.read": hasPermission(role, "requirement.read"),
    "requirement.write": hasPermission(role, "requirement.write"),
    "qualification.write": hasPermission(role, "qualification.write"),
    "research.contribute": hasPermission(role, "research.contribute"),
    "research.review": hasPermission(role, "research.review"),
    "offer.read": hasPermission(role, "offer.read"),
    "offer.manage": hasPermission(role, "offer.manage"),
    "offer.monitor": hasPermission(role, "offer.monitor"),
    "purchase.record": hasPermission(role, "purchase.record"),
    "purchase.correct": hasPermission(role, "purchase.correct"),
    "wishlist.manage": hasPermission(role, "wishlist.manage"),
    "activity.read": hasPermission(role, "activity.read"),
    "activity.comment": hasPermission(role, "activity.comment"),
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
