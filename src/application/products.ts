import { db } from "@/platform/db";
import { env } from "@/platform/env";
import {
  listActivityForProduct,
  recordAuditEvent,
  type ActivityItem,
} from "@/modules/activity/public";
import { getAsset } from "@/modules/media/public";
import {
  listPurchaseRecordsForProduct,
  type PurchaseRecordDto,
} from "@/modules/purchases/public";
import {
  changeProductStatus as changeProductStatusModule,
  createProduct,
  getProductInProject,
  updateProduct,
  type ProductDto,
  type ProductStatus,
} from "@/modules/products/public";
import { getProject } from "@/modules/projects/public";
import { AppError } from "@/shared/errors";
import type { Money } from "@/shared/money";
import {
  actorRef,
  parseOptionalMoney,
  permissionsFor,
  requireProjectPermission,
  type ApplicationActor,
} from "./actor";
import {
  getProjectRolePermissions,
  type Permission,
  type ProjectRole,
} from "@/modules/identity/public";

export interface ProductDetail {
  product: ProductDto;
  project: { id: string; title: string };
  role: ProjectRole;
  permissions: Record<Permission, boolean>;
  purchases: PurchaseRecordDto[];
  activity: ActivityItem[];
}

export async function addProduct(
  actor: ApplicationActor,
  input: {
    projectId: string;
    name: string;
    brand?: string | null;
    model?: string | null;
    variant?: string | null;
    description?: string | null;
    sourceUrl?: string | null;
    imageUrl?: string | null;
    imageAssetId?: string | null;
    targetAmount?: string | null;
    targetCurrency?: string | null;
  },
): Promise<ProductDto> {
  await requireProjectPermission(db, actor, input.projectId, "product.manage");
  if (input.imageAssetId) {
    const asset = await getAsset(db, input.imageAssetId);
    if (!asset) throw new AppError("validation", "Image not found");
  }
  const targetPrice = parseOptionalMoney(
    input.targetAmount,
    input.targetCurrency,
    env.defaultCurrency,
  );
  return db.transaction(async (tx) => {
    const created = await createProduct(tx, {
      projectId: input.projectId,
      name: input.name,
      brand: input.brand,
      model: input.model,
      variant: input.variant,
      description: input.description,
      sourceUrl: input.sourceUrl,
      imageUrl: input.imageUrl,
      imageAssetId: input.imageAssetId,
      targetPrice,
      createdBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "product.created",
      scopeType: "product",
      projectId: input.projectId,
      productId: created.id,
      targetType: "product",
      targetId: created.id,
      actor: actorRef(actor),
      newValues: { name: created.name, status: created.status, sourceUrl: created.sourceUrl },
    });
    return created;
  });
}

function sameProduct(left: ProductDto, right: ProductDto): boolean {
  return (
    left.name === right.name &&
    left.brand === right.brand &&
    left.model === right.model &&
    left.variant === right.variant &&
    left.description === right.description &&
    left.sourceUrl === right.sourceUrl &&
    left.imageUrl === right.imageUrl &&
    left.imageAssetId === right.imageAssetId &&
    JSON.stringify(left.targetPrice) === JSON.stringify(right.targetPrice)
  );
}

export async function updateProductDetails(
  actor: ApplicationActor,
  projectId: string,
  productId: string,
  input: {
    name?: string;
    brand?: string | null;
    model?: string | null;
    variant?: string | null;
    description?: string | null;
    sourceUrl?: string | null;
    imageUrl?: string | null;
    imageAssetId?: string | null;
    targetAmount?: string | null;
    targetCurrency?: string | null;
    reason?: string | null;
  },
): Promise<ProductDto> {
  await requireProjectPermission(db, actor, projectId, "product.manage");
  const before = await getProductInProject(db, projectId, productId);
  if (!before) throw new AppError("not_found", "Product not found");

  const changes: {
    name?: string;
    brand?: string | null;
    model?: string | null;
    variant?: string | null;
    description?: string | null;
    sourceUrl?: string | null;
    imageUrl?: string | null;
    imageAssetId?: string | null;
    targetPrice?: Money | null;
  } = {};
  if (input.name !== undefined) changes.name = input.name;
  if (input.brand !== undefined) changes.brand = input.brand;
  if (input.model !== undefined) changes.model = input.model;
  if (input.variant !== undefined) changes.variant = input.variant;
  if (input.description !== undefined) changes.description = input.description;
  if (input.sourceUrl !== undefined) changes.sourceUrl = input.sourceUrl;
  if (input.imageUrl !== undefined) changes.imageUrl = input.imageUrl;
  if (input.imageAssetId !== undefined) {
    if (input.imageAssetId) {
      const asset = await getAsset(db, input.imageAssetId);
      if (!asset) throw new AppError("validation", "Image not found");
    }
    changes.imageAssetId = input.imageAssetId;
  }
  if (input.targetAmount !== undefined) {
    changes.targetPrice = parseOptionalMoney(
      input.targetAmount,
      input.targetCurrency,
      env.defaultCurrency,
    );
  } else if (input.targetCurrency !== undefined) {
    throw new AppError("validation", "Enter a target price or clear it");
  }

  if (Object.keys(changes).length === 0) return before;
  return db.transaction(async (tx) => {
    const updated = await updateProduct(tx, productId, changes);
    if (sameProduct(before, updated)) return before;
    await recordAuditEvent(tx, {
      eventType: "product.updated",
      scopeType: "product",
      projectId,
      productId,
      targetType: "product",
      targetId: productId,
      actor: actorRef(actor),
      previousValues: before,
      newValues: updated,
      reason: input.reason ?? null,
    });
    return updated;
  });
}

export async function changeProductStatus(
  actor: ApplicationActor,
  projectId: string,
  productId: string,
  status: ProductStatus,
  reason?: string | null,
): Promise<ProductDto> {
  await requireProjectPermission(db, actor, projectId, "product.select");
  const before = await getProductInProject(db, projectId, productId);
  if (!before) throw new AppError("not_found", "Product not found");
  if (before.status === status) return before;
  return db.transaction(async (tx) => {
    const updated = await changeProductStatusModule(tx, productId, status);
    await recordAuditEvent(tx, {
      eventType: "product.status_changed",
      scopeType: "product",
      projectId,
      productId,
      targetType: "product",
      targetId: productId,
      actor: actorRef(actor),
      previousValues: { status: before.status, productName: before.name },
      newValues: { status: updated.status, productName: before.name },
      reason: reason ?? null,
    });
    return updated;
  });
}

export async function getProductDetail(
  actor: ApplicationActor,
  projectId: string,
  productId: string,
): Promise<ProductDetail> {
  const role = await requireProjectPermission(db, actor, projectId, "product.read");
  const product = await getProductInProject(db, projectId, productId);
  if (!product) throw new AppError("not_found", "Product not found");
  const project = await getProject(db, projectId);
  if (!project) throw new AppError("not_found", "Project not found");
  const purchases = await listPurchaseRecordsForProduct(db, projectId, productId);
  const activity = await listActivityForProduct(db, projectId, productId, 200);
  return {
    product,
    project: { id: project.id, title: project.title },
    role,
    permissions: permissionsFor(await getProjectRolePermissions(db, role), actor.scopes),
    purchases,
    activity,
  };
}
