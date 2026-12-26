import { db } from "@/platform/db";
import { recordAuditEvent } from "@/modules/activity/public";
import {
  listGrantsForPrincipal,
  listProjectRoleDefinitions,
  type Permission,
  type ProjectRole,
} from "@/modules/identity/public";
import {
  listProductsForProjects,
  type ProductDto,
} from "@/modules/products/public";
import { getProject, listProjects } from "@/modules/projects/public";
import {
  getWishlistIntent,
  listPurchaseRecordsForProjects,
  listWishlistIntents,
  removeWishlistIntent,
  setWishlistIntent,
  type PurchaseRecordDto,
  type WishlistIntentDto,
  type WishlistPreference,
} from "@/modules/purchases/public";
import { AppError } from "@/shared/errors";
import {
  actorRef,
  permissionsFor,
  requireProjectPermission,
  type ApplicationActor,
} from "./actor";

export interface WishlistEntry {
  project: import("@/modules/projects/public").ProjectDto;
  role: ProjectRole;
  permissions: Record<Permission, boolean>;
  intent: WishlistIntentDto;
  products: ProductDto[];
  purchases: PurchaseRecordDto[];
}

export async function listWishlist(actor: ApplicationActor): Promise<WishlistEntry[]> {
  const grants = await listGrantsForPrincipal(db, actor.id);
  if (grants.length === 0) return [];
  const roleByProject = new Map(grants.map((grant) => [grant.projectId, grant.role]));
  const intents = await listWishlistIntents(
    db,
    grants.map((grant) => grant.projectId),
  );
  if (intents.length === 0) return [];
  const intentByProject = new Map(intents.map((intent) => [intent.projectId, intent]));
  const projectIds = intents.map((intent) => intent.projectId);
  const projects = (await listProjects(db, projectIds)).filter((project) => !project.archivedAt);
  const visibleIds = projects.map((project) => project.id);
  const [products, purchases, roleDefinitions] = await Promise.all([
    listProductsForProjects(db, visibleIds),
    listPurchaseRecordsForProjects(db, visibleIds),
    listProjectRoleDefinitions(db),
  ]);
  const permissionsByRole = new Map(
    roleDefinitions.map((definition) => [definition.role, definition.permissions]),
  );
  const productsByProject = new Map<string, ProductDto[]>();
  for (const product of products) {
    const list = productsByProject.get(product.projectId) ?? [];
    list.push(product);
    productsByProject.set(product.projectId, list);
  }
  const purchasesByProject = new Map<string, PurchaseRecordDto[]>();
  for (const purchase of purchases) {
    const list = purchasesByProject.get(purchase.projectId) ?? [];
    list.push(purchase);
    purchasesByProject.set(purchase.projectId, list);
  }

  return projects.map((project) => {
    const intent = intentByProject.get(project.id);
    const role = roleByProject.get(project.id) as ProjectRole;
    if (!intent) throw new AppError("not_found", "Wishlist intent not found");
    return {
      project,
      role,
      permissions: permissionsFor(permissionsByRole.get(role) ?? [], actor.scopes),
      intent,
      products: productsByProject.get(project.id) ?? [],
      purchases: purchasesByProject.get(project.id) ?? [],
    };
  });
}

export async function setWishlist(
  actor: ApplicationActor,
  projectId: string,
  input: { preference: WishlistPreference; notes?: string | null },
): Promise<WishlistIntentDto> {
  await requireProjectPermission(db, actor, projectId, "wishlist.manage");
  const project = await getProject(db, projectId);
  if (!project) throw new AppError("not_found", "Project not found");
  const before = await getWishlistIntent(db, projectId);
  const notes = input.notes?.trim() || null;
  if (before && before.preference === input.preference && (before.notes ?? null) === notes) {
    return before;
  }
  return db.transaction(async (tx) => {
    const intent = await setWishlistIntent(tx, {
      projectId,
      preference: input.preference,
      notes,
      actorId: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: before ? "project.wishlist_updated" : "project.wishlist_added",
      scopeType: "project",
      projectId,
      targetType: "project",
      targetId: projectId,
      actor: actorRef(actor),
      previousValues: before
        ? { preference: before.preference, notes: before.notes }
        : null,
      newValues: { preference: intent.preference, notes: intent.notes },
    });
    return intent;
  });
}

export async function removeWishlist(
  actor: ApplicationActor,
  projectId: string,
): Promise<void> {
  await requireProjectPermission(db, actor, projectId, "wishlist.manage");
  const before = await getWishlistIntent(db, projectId);
  if (!before) return;
  await db.transaction(async (tx) => {
    await removeWishlistIntent(tx, projectId);
    await recordAuditEvent(tx, {
      eventType: "project.wishlist_removed",
      scopeType: "project",
      projectId,
      targetType: "project",
      targetId: projectId,
      actor: actorRef(actor),
      previousValues: { preference: before.preference, notes: before.notes },
    });
  });
}
