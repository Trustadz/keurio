import { db } from "@/platform/db";
import { env } from "@/platform/env";
import { recordAuditEvent } from "@/modules/activity/public";
import { getProductInProject } from "@/modules/products/public";
import {
  correctPurchase as correctPurchaseModule,
  getPurchaseRecord,
  recordPurchase as recordPurchaseModule,
  voidPurchase as voidPurchaseModule,
  type PurchaseRecordDto,
} from "@/modules/purchases/public";
import { AppError } from "@/shared/errors";
import {
  actorRef,
  parseOptionalMoney,
  requireProjectPermission,
  type ApplicationActor,
} from "./actor";

export async function recordPurchase(
  actor: ApplicationActor,
  input: {
    projectId: string;
    productId: string;
    quantity: number;
    acquiredOn: string;
    amount?: string | null;
    currency?: string | null;
    retailer?: string | null;
    note?: string | null;
  },
): Promise<PurchaseRecordDto> {
  await requireProjectPermission(db, actor, input.projectId, "purchase.record");
  const product = await getProductInProject(db, input.projectId, input.productId);
  if (!product) throw new AppError("not_found", "Product not found");
  const amount = parseOptionalMoney(input.amount, input.currency, env.defaultCurrency);
  return db.transaction(async (tx) => {
    const created = await recordPurchaseModule(tx, {
      projectId: input.projectId,
      productId: input.productId,
      quantity: input.quantity,
      acquiredOn: input.acquiredOn,
      amount,
      retailer: input.retailer,
      note: input.note,
      recordedBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "purchase.recorded",
      scopeType: "project",
      projectId: input.projectId,
      productId: input.productId,
      targetType: "purchase",
      targetId: created.id,
      actor: actorRef(actor),
      newValues: {
        productId: created.productId,
        productName: product.name,
        quantity: created.quantity,
        acquiredOn: created.acquiredOn,
        amount: created.amount,
        retailer: created.retailer,
      },
    });
    return created;
  });
}

export async function correctPurchase(
  actor: ApplicationActor,
  purchaseId: string,
  input: {
    quantity: number;
    acquiredOn: string;
    amount?: string | null;
    currency?: string | null;
    retailer?: string | null;
    note?: string | null;
    reason?: string | null;
  },
): Promise<PurchaseRecordDto> {
  const before = await getPurchaseRecord(db, purchaseId);
  if (!before) throw new AppError("not_found", "Purchase record not found");
  await requireProjectPermission(db, actor, before.projectId, "purchase.correct");
  const amount = parseOptionalMoney(input.amount, input.currency, env.defaultCurrency);
  const product = await getProductInProject(db, before.projectId, before.productId);
  return db.transaction(async (tx) => {
    const replacement = await correctPurchaseModule(tx, {
      purchaseId,
      quantity: input.quantity,
      acquiredOn: input.acquiredOn,
      amount,
      retailer: input.retailer,
      note: input.note,
      recordedBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "purchase.corrected",
      scopeType: "project",
      projectId: before.projectId,
      productId: before.productId,
      targetType: "purchase",
      targetId: replacement.id,
      actor: actorRef(actor),
      previousValues: before,
      newValues: { ...replacement, productName: product?.name ?? null },
      reason: input.reason ?? null,
    });
    return replacement;
  });
}

export async function voidPurchase(
  actor: ApplicationActor,
  purchaseId: string,
  reason?: string | null,
): Promise<PurchaseRecordDto> {
  const before = await getPurchaseRecord(db, purchaseId);
  if (!before) throw new AppError("not_found", "Purchase record not found");
  await requireProjectPermission(db, actor, before.projectId, "purchase.correct");
  const product = await getProductInProject(db, before.projectId, before.productId);
  return db.transaction(async (tx) => {
    const updated = await voidPurchaseModule(tx, purchaseId);
    await recordAuditEvent(tx, {
      eventType: "purchase.voided",
      scopeType: "project",
      projectId: before.projectId,
      productId: before.productId,
      targetType: "purchase",
      targetId: purchaseId,
      actor: actorRef(actor),
      previousValues: { status: before.status, productName: product?.name ?? null },
      newValues: { status: updated.status, productName: product?.name ?? null },
      reason: reason ?? null,
    });
    return updated;
  });
}
