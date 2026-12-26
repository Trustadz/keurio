import { db } from "@/platform/db";
import { env } from "@/platform/env";
import {
  createComment,
  editComment as editCommentModule,
  getComment,
  listActivityForProjects,
  listCommentRevisions,
  recordAuditEvent,
  type ActivityItem,
} from "@/modules/activity/public";
import {
  countProjectOwners,
  getProjectRole,
  getPrincipal,
  grantProjectRole,
  getProjectRolePermissions,
  listEnabledAgents,
  listEnabledUsers,
  listProjectRoleDefinitions,
  listGrantsForPrincipal,
  listProjectGrants,
  revokeProjectRole,
  type ProjectGrantDto,
  type Permission,
  type ProjectRole,
} from "@/modules/identity/public";
import {
  getWishlistIntent,
  listPurchaseRecordsForProject,
  listWishlistIntents,
  type PurchaseRecordDto,
  type WishlistIntentDto,
} from "@/modules/purchases/public";
import {
  changeWorkflow,
  createProject,
  getProject,
  listProjects as listProjectRows,
  reorderProject as reorderProjectModule,
  searchProjects,
  setProjectArchived,
  updateProject,
  type ProjectDto,
  type WorkflowStage,
} from "@/modules/projects/public";
import {
  getAsset,
} from "@/modules/media/public";
import {
  createProduct,
  getProductInProject,
  listProductsForProject,
  listProductsForProjects,
  projectIdsWithProductMatching,
  type ProductDto,
} from "@/modules/products/public";
import { AppError } from "@/shared/errors";
import type { Money } from "@/shared/money";
import {
  actorRef,
  parseOptionalMoney,
  permissionsFor,
  requireProjectPermission,
  type ApplicationActor,
} from "./actor";

export interface ProjectSummary {
  project: ProjectDto;
  role: ProjectRole;
  permissions: Record<Permission, boolean>;
  products: ProductDto[];
  wishlist: WishlistIntentDto | null;
}

export interface ProjectDetail extends ProjectSummary {
  purchases: PurchaseRecordDto[];
  activity: ActivityItem[];
  grants: ProjectGrantDto[] | null;
  shareableUsers: Array<{
    id: string;
    name: string;
    email: string | null;
    role: "user" | "admin" | null;
  }> | null;
}

export interface ProjectListOptions {
  scope?: "active" | "archived" | "all";
  q?: string;
}

function normalizeOptionalText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function budgetEqual(left: Money | null, right: Money | null): boolean {
  if (!left || !right) return left === right;
  return left.amountMinor === right.amountMinor && left.currency === right.currency;
}

function summarizeProject(
  project: ProjectDto,
  role: ProjectRole,
  rolePermissions: readonly Permission[],
  products: ProductDto[],
  wishlist: WishlistIntentDto | null,
  scopes?: readonly Permission[],
): ProjectSummary {
  return {
    project: {
      ...project,
      // Never expose raw global rank; ordering is carried by the array itself.
    },
    role,
    permissions: permissionsFor(rolePermissions, scopes),
    products,
    wishlist,
  };
}

export async function listProjects(
  actor: ApplicationActor,
  options: ProjectListOptions = {},
): Promise<ProjectSummary[]> {
  const grants = await listGrantsForPrincipal(db, actor.id);
  if (grants.length === 0) return [];
  const roleByProject = new Map(grants.map((grant) => [grant.projectId, grant.role]));
  const accessibleIds = grants.map((grant) => grant.projectId);
  const term = options.q?.trim() ?? "";
  const scope = options.scope ?? "active";

  let projectRows: ProjectDto[];
  if (term) {
    const titleMatches = await searchProjects(db, accessibleIds, term);
    const productMatches = await projectIdsWithProductMatching(db, accessibleIds, term);
    const matchingIds = new Set<string>([
      ...titleMatches.map((row) => row.id),
      ...productMatches,
    ]);
    projectRows = await listProjectRows(db, [...matchingIds]);
  } else {
    projectRows = await listProjectRows(db, accessibleIds);
  }

  projectRows = projectRows.filter((row) => {
    if (scope === "active") return row.archivedAt === null;
    if (scope === "archived") return row.archivedAt !== null;
    return true;
  });

  const ids = projectRows.map((row) => row.id);
  const [products, intents, roleDefinitions] = await Promise.all([
    listProductsForProjects(db, ids),
    listWishlistIntentRows(ids),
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
  const intentByProject = new Map(intents.map((intent) => [intent.projectId, intent]));

  return projectRows.map((row) =>
    summarizeProject(
      row,
      roleByProject.get(row.id) as ProjectRole,
      permissionsByRole.get(roleByProject.get(row.id) as ProjectRole) ?? [],
      productsByProject.get(row.id) ?? [],
      intentByProject.get(row.id) ?? null,
      actor.scopes,
    ),
  );
}

async function listWishlistIntentRows(ids: string[]): Promise<WishlistIntentDto[]> {
  if (ids.length === 0) return [];
  return listWishlistIntents(db, ids);
}

export async function getProjectDetail(
  actor: ApplicationActor,
  projectId: string,
): Promise<ProjectDetail> {
  const role = await requireProjectPermission(db, actor, projectId, "project.read");
  const project = await getProject(db, projectId);
  if (!project) throw new AppError("not_found", "Project not found");
  const products = await listProductsForProject(db, projectId);
  const wishlist = await getWishlistIntent(db, projectId);
  const purchases = await listPurchaseRecordsForProject(db, projectId);
  const activity = await listActivityForProjects(db, [projectId], 200);
  const permissions = permissionsFor(
    await getProjectRolePermissions(db, role),
    actor.scopes,
  );

  let grants: ProjectGrantDto[] | null = null;
  let shareableUsers: ProjectDetail["shareableUsers"] = null;
  if (permissions["project.access"]) {
    grants = await listProjectGrants(db, projectId);
    const grantedIds = grants.map((grant) => grant.principalId);
    const [shareableUsersList, shareableAgents] = await Promise.all([
      listEnabledUsers(db, grantedIds),
      listEnabledAgents(db, grantedIds),
    ]);
    shareableUsers = [
      ...shareableUsersList.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      })),
      ...shareableAgents.map((agent) => ({
        id: agent.id,
        name: agent.name,
        email: null,
        role: null,
      })),
    ];
  }

  return {
    project,
    role,
    permissions,
    products,
    wishlist,
    purchases,
    activity,
    grants,
    shareableUsers,
  };
}

export async function captureProject(
  actor: ApplicationActor,
  input: {
    title: string;
    description?: string | null;
    budgetAmount?: string | null;
    budgetCurrency?: string | null;
    blockerNote?: string | null;
    shoppingIntent?: string | null;
  },
): Promise<ProjectDto> {
  const budget = parseOptionalMoney(input.budgetAmount, input.budgetCurrency, env.defaultCurrency);
  return db.transaction(async (tx) => {
    const created = await createProject(tx, {
      title: input.title,
      description: input.description?.trim() || null,
      budget,
      blockerNote: input.blockerNote?.trim() || null,
      shoppingIntent: input.shoppingIntent?.trim() || null,
      createdBy: actor.id,
    });
    await grantProjectRole(tx, {
      projectId: created.id,
      principalId: actor.id,
      role: "owner",
      grantedBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "project.created",
      scopeType: "project",
      projectId: created.id,
      targetType: "project",
      targetId: created.id,
      actor: actorRef(actor),
      newValues: {
        title: created.title,
        workflow: created.workflow,
        budget: created.budget,
        owner: actor.id,
      },
    });
    return created;
  });
}

function hostnameFromUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new AppError("validation", "Enter a valid product URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError("validation", "Product URL must use http or https");
  }
  if (parsed.username || parsed.password) {
    throw new AppError("validation", "Product URL must not contain credentials");
  }
  return parsed.hostname.replace(/^www\./i, "") || "product";
}

export async function captureProduct(
  actor: ApplicationActor,
  input: {
    projectTitle?: string | null;
    productName?: string | null;
    sourceUrl?: string | null;
    targetAmount?: string | null;
    targetCurrency?: string | null;
  },
): Promise<{ projectId: string; productId: string }> {
  const rawProductName = input.productName?.trim() ?? "";
  const rawSourceUrl = input.sourceUrl?.trim() ?? "";
  if (!rawProductName && !rawSourceUrl) {
    throw new AppError("validation", "A product name or a product URL is required");
  }
  const hostname = rawSourceUrl ? hostnameFromUrl(rawSourceUrl) : "product";
  const productName = rawProductName || hostname;
  const projectTitle = input.projectTitle?.trim() || productName;
  const targetPrice = parseOptionalMoney(input.targetAmount, input.targetCurrency, env.defaultCurrency);

  return db.transaction(async (tx) => {
    const project = await createProject(tx, {
      title: projectTitle,
      createdBy: actor.id,
    });
    const product = await createProduct(tx, {
      projectId: project.id,
      name: productName,
      sourceUrl: rawSourceUrl || null,
      targetPrice,
      createdBy: actor.id,
    });
    await grantProjectRole(tx, {
      projectId: project.id,
      principalId: actor.id,
      role: "owner",
      grantedBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "project.created",
      scopeType: "project",
      projectId: project.id,
      targetType: "project",
      targetId: project.id,
      actor: actorRef(actor),
      newValues: { title: project.title, workflow: project.workflow, owner: actor.id },
    });
    await recordAuditEvent(tx, {
      eventType: "product.created",
      scopeType: "product",
      projectId: project.id,
      productId: product.id,
      targetType: "product",
      targetId: product.id,
      actor: actorRef(actor),
      newValues: { name: product.name, sourceUrl: product.sourceUrl, status: product.status },
    });
    return { projectId: project.id, productId: product.id };
  });
}

export async function updateProjectDetails(
  actor: ApplicationActor,
  projectId: string,
  input: {
    title?: string;
    description?: string | null;
    imageAssetId?: string | null;
    budgetAmount?: string | null;
    budgetCurrency?: string | null;
    blockerNote?: string | null;
    shoppingIntent?: string | null;
    reason?: string | null;
  },
): Promise<ProjectDto> {
  await requireProjectPermission(db, actor, projectId, "project.edit");
  const before = await getProject(db, projectId);
  if (!before) throw new AppError("not_found", "Project not found");

  const changes: {
    title?: string;
    description?: string | null;
    imageAssetId?: string | null;
    budget?: Money | null;
    blockerNote?: string | null;
    shoppingIntent?: string | null;
  } = {};
  if (input.title !== undefined) changes.title = input.title.trim();
  const description = normalizeOptionalText(input.description);
  if (description !== undefined) changes.description = description;
  if (input.imageAssetId !== undefined) {
    if (input.imageAssetId) {
      const asset = await getAsset(db, input.imageAssetId);
      if (!asset) throw new AppError("validation", "Image not found");
    }
    changes.imageAssetId = input.imageAssetId;
  }
  const blocker = normalizeOptionalText(input.blockerNote);
  if (blocker !== undefined) changes.blockerNote = blocker;
  const intent = normalizeOptionalText(input.shoppingIntent);
  if (intent !== undefined) changes.shoppingIntent = intent;
  if (input.budgetAmount !== undefined) {
    changes.budget = parseOptionalMoney(input.budgetAmount, input.budgetCurrency, env.defaultCurrency);
  } else if (input.budgetCurrency !== undefined) {
    throw new AppError("validation", "Enter a budget amount or clear the budget");
  }

  const changed =
    (changes.title !== undefined && changes.title !== before.title) ||
    (changes.description !== undefined && changes.description !== before.description) ||
    (changes.imageAssetId !== undefined && changes.imageAssetId !== before.imageAssetId) ||
    (changes.budget !== undefined && !budgetEqual(changes.budget, before.budget)) ||
    (changes.blockerNote !== undefined && changes.blockerNote !== before.blockerNote) ||
    (changes.shoppingIntent !== undefined && changes.shoppingIntent !== before.shoppingIntent);
  if (!changed) return before;

  return db.transaction(async (tx) => {
    const updated = await updateProject(tx, projectId, changes);
    await recordAuditEvent(tx, {
      eventType: "project.updated",
      scopeType: "project",
      projectId,
      targetType: "project",
      targetId: projectId,
      actor: actorRef(actor),
      previousValues: {
        title: before.title,
        description: before.description,
        imageAssetId: before.imageAssetId,
        budget: before.budget,
        blockerNote: before.blockerNote,
        shoppingIntent: before.shoppingIntent,
      },
      newValues: {
        title: updated.title,
        description: updated.description,
        imageAssetId: updated.imageAssetId,
        budget: updated.budget,
        blockerNote: updated.blockerNote,
        shoppingIntent: updated.shoppingIntent,
      },
      reason: input.reason ?? null,
    });
    return updated;
  });
}

export async function changeProjectWorkflow(
  actor: ApplicationActor,
  projectId: string,
  workflow: WorkflowStage,
  reason?: string | null,
): Promise<ProjectDto> {
  await requireProjectPermission(db, actor, projectId, "project.workflow");
  const before = await getProject(db, projectId);
  if (!before) throw new AppError("not_found", "Project not found");
  if (before.workflow === workflow) return before;
  return db.transaction(async (tx) => {
    const updated = await changeWorkflow(tx, projectId, workflow);
    await recordAuditEvent(tx, {
      eventType: "project.workflow_changed",
      scopeType: "project",
      projectId,
      targetType: "project",
      targetId: projectId,
      actor: actorRef(actor),
      previousValues: { workflow: before.workflow },
      newValues: { workflow: updated.workflow },
      reason: reason ?? null,
    });
    return updated;
  });
}

export async function completeProject(
  actor: ApplicationActor,
  projectId: string,
  reason?: string | null,
): Promise<ProjectDto> {
  await requireProjectPermission(db, actor, projectId, "project.workflow");
  const before = await getProject(db, projectId);
  if (!before) throw new AppError("not_found", "Project not found");
  if (before.workflow === "purchased") return before;
  return db.transaction(async (tx) => {
    const updated = await changeWorkflow(tx, projectId, "purchased");
    await recordAuditEvent(tx, {
      eventType: "project.completed",
      scopeType: "project",
      projectId,
      targetType: "project",
      targetId: projectId,
      actor: actorRef(actor),
      previousValues: { workflow: before.workflow },
      newValues: { workflow: updated.workflow },
      reason: reason ?? null,
    });
    return updated;
  });
}

export async function archiveProject(
  actor: ApplicationActor,
  projectId: string,
  archived: boolean,
  reason?: string | null,
): Promise<ProjectDto> {
  await requireProjectPermission(db, actor, projectId, "project.archive");
  const before = await getProject(db, projectId);
  if (!before) throw new AppError("not_found", "Project not found");
  if (Boolean(before.archivedAt) === archived) return before;
  return db.transaction(async (tx) => {
    const updated = await setProjectArchived(tx, projectId, archived);
    await recordAuditEvent(tx, {
      eventType: archived ? "project.archived" : "project.unarchived",
      scopeType: "project",
      projectId,
      targetType: "project",
      targetId: projectId,
      actor: actorRef(actor),
      reason: reason ?? null,
    });
    return updated;
  });
}

export async function reorderProject(
  actor: ApplicationActor,
  projectId: string,
  targetProjectId: string,
  position: "before" | "after",
): Promise<void> {
  await requireProjectPermission(db, actor, projectId, "project.priority");
  await requireProjectPermission(db, actor, targetProjectId, "project.read");
  if (projectId === targetProjectId) return;
  const [moving, target] = await Promise.all([
    getProject(db, projectId),
    getProject(db, targetProjectId),
  ]);
  if (!moving || !target) throw new AppError("not_found", "Project not found");
  for (const row of [moving, target]) {
    if (row.archivedAt) throw new AppError("invalid_state", "Archived projects are not reordered");
    if (row.workflow === "purchased") {
      throw new AppError("invalid_state", "Purchased projects are outside the active priority list");
    }
  }
  await db.transaction(async (tx) => {
    await reorderProjectModule(tx, {
      projectId,
      targetProjectId,
      position,
    });
    await recordAuditEvent(tx, {
      eventType: "project.reordered",
      scopeType: "project",
      projectId,
      targetType: "project",
      targetId: projectId,
      actor: actorRef(actor),
      newValues: { targetProjectId, position },
    });
  });
}

export async function grantProjectAccess(
  actor: ApplicationActor,
  projectId: string,
  userId: string,
  role: ProjectRole,
  reason?: string | null,
): Promise<void> {
  await requireProjectPermission(db, actor, projectId, "project.access");
  const current = await getProjectRole(db, projectId, userId);
  const target = await getPrincipal(db, userId);
  if (!target) throw new AppError("not_found", "Account not found");
  if (current === role) return;
  if (current === "owner" && role !== "owner") {
    const owners = await countProjectOwners(db, projectId);
    if (owners <= 1) throw new AppError("invalid_state", "Keari needs at least one project owner");
  }
  await db.transaction(async (tx) => {
    await grantProjectRole(tx, {
      projectId,
      principalId: userId,
      role,
      grantedBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: current ? "access.changed" : "access.granted",
      scopeType: "project",
      projectId,
      targetType: "user",
      targetId: userId,
      actor: actorRef(actor),
      previousValues: current ? { role: current, targetName: target.displayName } : null,
      newValues: { role, targetName: target.displayName },
      reason: reason ?? null,
    });
  });
}

export async function revokeProjectAccess(
  actor: ApplicationActor,
  projectId: string,
  userId: string,
  reason?: string | null,
): Promise<void> {
  await requireProjectPermission(db, actor, projectId, "project.access");
  const current = await getProjectRole(db, projectId, userId);
  if (!current) throw new AppError("not_found", "That account does not have access");
  const target = await getPrincipal(db, userId);
  if (current === "owner") {
    const owners = await countProjectOwners(db, projectId);
    if (owners <= 1) throw new AppError("invalid_state", "Keari needs at least one project owner");
  }
  await db.transaction(async (tx) => {
    await revokeProjectRole(tx, projectId, userId);
    await recordAuditEvent(tx, {
      eventType: "access.revoked",
      scopeType: "project",
      projectId,
      targetType: "user",
      targetId: userId,
      actor: actorRef(actor),
      previousValues: { role: current, targetName: target?.displayName ?? null },
      reason: reason ?? null,
    });
  });
}

export async function listShareableUsers(actor: ApplicationActor, projectId: string) {
  await requireProjectPermission(db, actor, projectId, "project.access");
  const grants = await listProjectGrants(db, projectId);
  const grantedIds = new Set(grants.map((grant) => grant.principalId));
  const [users, agents] = await Promise.all([
    listEnabledUsers(db, [...grantedIds]),
    listEnabledAgents(db, [...grantedIds]),
  ]);
  return [
    ...users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    })),
    ...agents.map((agent) => ({
      id: agent.id,
      name: agent.name,
      email: null,
      role: null,
    })),
  ];
}

export async function addComment(
  actor: ApplicationActor,
  input: { projectId: string; productId?: string | null; body: string },
) {
  await requireProjectPermission(db, actor, input.projectId, "activity.comment");
  if (input.productId) {
    const product = await getProductInProject(db, input.projectId, input.productId);
    if (!product) throw new AppError("not_found", "Product not found");
  }
  return createComment(db, {
    projectId: input.projectId,
    productId: input.productId ?? null,
    author: actorRef(actor),
    body: input.body,
  });
}

export async function editComment(
  actor: ApplicationActor,
  commentId: string,
  body: string,
) {
  const existing = await getComment(db, commentId);
  if (!existing) throw new AppError("not_found", "Comment not found");
  await requireProjectPermission(db, actor, existing.projectId, "activity.comment");
  return editCommentModule(db, {
    commentId,
    editor: actorRef(actor),
    body,
  });
}

export async function getActivityFeed(actor: ApplicationActor, limit = 100): Promise<ActivityItem[]> {
  const grants = await listGrantsForPrincipal(db, actor.id);
  if (grants.length === 0) return [];
  return listActivityForProjects(
    db,
    grants.map((grant) => grant.projectId),
    limit,
  );
}

export async function getCommentRevisions(actor: ApplicationActor, commentId: string) {
  const existing = await getComment(db, commentId);
  if (!existing) throw new AppError("not_found", "Comment not found");
  await requireProjectPermission(db, actor, existing.projectId, "activity.read");
  return listCommentRevisions(db, commentId);
}
