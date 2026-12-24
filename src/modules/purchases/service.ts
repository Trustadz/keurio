import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import { AppError } from "@/shared/errors";
import type { Money } from "@/shared/money";
import { moneyFromParts, normalizeCurrency } from "@/shared/money";
import { purchaseRecord, wishlistIntent } from "./schema";

export const WISHLIST_PREFERENCES = ["exact", "alternatives", "still_deciding"] as const;
export type WishlistPreference = (typeof WISHLIST_PREFERENCES)[number];

export const PURCHASE_STATUSES = ["active", "corrected", "voided"] as const;
export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];

export interface WishlistIntentDto {
  id: string;
  projectId: string;
  preference: WishlistPreference;
  notes: string | null;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseRecordDto {
  id: string;
  projectId: string;
  productId: string;
  quantity: number;
  acquiredOn: string;
  amount: Money | null;
  retailer: string | null;
  note: string | null;
  status: PurchaseStatus;
  supersedesId: string | null;
  recordedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

function toWishlistDto(row: typeof wishlistIntent.$inferSelect): WishlistIntentDto {
  return {
    id: row.id,
    projectId: row.projectId,
    preference: row.preference,
    notes: row.notes,
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toPurchaseDto(row: typeof purchaseRecord.$inferSelect): PurchaseRecordDto {
  return {
    id: row.id,
    projectId: row.projectId,
    productId: row.productId,
    quantity: row.quantity,
    acquiredOn: row.acquiredOn,
    amount: moneyFromParts(row.amountMinor, row.currency),
    retailer: row.retailer,
    note: row.note,
    status: row.status,
    supersedesId: row.supersedesId,
    recordedBy: row.recordedBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function normalizeNotes(value: string | null | undefined, field: string, max = 4000): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) throw new AppError("validation", `${field} is too long`);
  return trimmed;
}

function normalizeRetailer(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 200) throw new AppError("validation", "Retailer is too long");
  return trimmed;
}

function validateDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AppError("validation", "Invalid purchase date");
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError("validation", "Invalid purchase date");
  }
  return value;
}

function validateQuantity(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 100000) {
    throw new AppError("validation", "Quantity must be a positive whole number");
  }
  return value;
}

function validateAmount(money: Money | null): Money | null {
  if (!money) return null;
  if (!Number.isInteger(money.amountMinor) || money.amountMinor < 0) {
    throw new AppError("validation", "Purchase amount cannot be negative");
  }
  return { amountMinor: money.amountMinor, currency: normalizeCurrency(money.currency) };
}

export async function getWishlistIntent(
  executor: DatabaseExecutor,
  projectId: string,
): Promise<WishlistIntentDto | null> {
  const [row] = await executor
    .select()
    .from(wishlistIntent)
    .where(eq(wishlistIntent.projectId, projectId))
    .limit(1);
  return row ? toWishlistDto(row) : null;
}

export async function listWishlistIntents(
  executor: DatabaseExecutor,
  projectIds: string[],
): Promise<WishlistIntentDto[]> {
  if (projectIds.length === 0) return [];
  const rows = await executor
    .select()
    .from(wishlistIntent)
    .where(inArray(wishlistIntent.projectId, projectIds))
    .orderBy(asc(wishlistIntent.createdAt));
  return rows.map(toWishlistDto);
}

export async function setWishlistIntent(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    preference: string;
    notes?: string | null;
    actorId: string;
  },
): Promise<WishlistIntentDto> {
  if (!(WISHLIST_PREFERENCES as readonly string[]).includes(input.preference)) {
    throw new AppError("validation", "Unknown wishlist preference");
  }
  const notes = normalizeNotes(input.notes, "Wishlist notes");
  const [row] = await executor
    .insert(wishlistIntent)
    .values({
      id: randomUUID(),
      projectId: input.projectId,
      preference: input.preference as WishlistPreference,
      notes,
      createdBy: input.actorId,
      updatedBy: input.actorId,
    })
    .onConflictDoUpdate({
      target: wishlistIntent.projectId,
      set: {
        preference: input.preference as WishlistPreference,
        notes,
        updatedBy: input.actorId,
        updatedAt: new Date(),
      },
    })
    .returning();
  if (!row) throw new AppError("conflict", "Wishlist intent could not be saved");
  return toWishlistDto(row);
}

export async function removeWishlistIntent(
  executor: DatabaseExecutor,
  projectId: string,
): Promise<void> {
  await executor.delete(wishlistIntent).where(eq(wishlistIntent.projectId, projectId));
}

export async function getPurchaseRecord(
  executor: DatabaseExecutor,
  purchaseId: string,
): Promise<PurchaseRecordDto | null> {
  const [row] = await executor
    .select()
    .from(purchaseRecord)
    .where(eq(purchaseRecord.id, purchaseId))
    .limit(1);
  return row ? toPurchaseDto(row) : null;
}

export async function listPurchaseRecordsForProject(
  executor: DatabaseExecutor,
  projectId: string,
): Promise<PurchaseRecordDto[]> {
  const rows = await executor
    .select()
    .from(purchaseRecord)
    .where(eq(purchaseRecord.projectId, projectId))
    .orderBy(desc(purchaseRecord.acquiredOn), desc(purchaseRecord.createdAt));
  return rows.map(toPurchaseDto);
}

export async function listPurchaseRecordsForProduct(
  executor: DatabaseExecutor,
  projectId: string,
  productId: string,
): Promise<PurchaseRecordDto[]> {
  const rows = await executor
    .select()
    .from(purchaseRecord)
    .where(and(eq(purchaseRecord.projectId, projectId), eq(purchaseRecord.productId, productId)))
    .orderBy(desc(purchaseRecord.createdAt));
  return rows.map(toPurchaseDto);
}

export async function recordPurchase(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    productId: string;
    quantity: number;
    acquiredOn: string;
    amount?: Money | null;
    retailer?: string | null;
    note?: string | null;
    recordedBy: string;
  },
): Promise<PurchaseRecordDto> {
  const id = randomUUID();
  const amount = validateAmount(input.amount ?? null);
  await executor.insert(purchaseRecord).values({
    id,
    projectId: input.projectId,
    productId: input.productId,
    quantity: validateQuantity(input.quantity),
    acquiredOn: validateDate(input.acquiredOn),
    amountMinor: amount?.amountMinor ?? null,
    currency: amount?.currency ?? null,
    retailer: normalizeRetailer(input.retailer),
    note: normalizeNotes(input.note, "Purchase note"),
    recordedBy: input.recordedBy,
  });
  return (await getPurchaseRecord(executor, id)) as PurchaseRecordDto;
}

export async function correctPurchase(
  executor: DatabaseExecutor,
  input: {
    purchaseId: string;
    quantity: number;
    acquiredOn: string;
    amount?: Money | null;
    retailer?: string | null;
    note?: string | null;
    recordedBy: string;
  },
): Promise<PurchaseRecordDto> {
  const old = await getPurchaseRecord(executor, input.purchaseId);
  if (!old) throw new AppError("not_found", "Purchase record not found");
  if (old.status !== "active") throw new AppError("invalid_state", "Only an active purchase can be corrected");

  const amount = validateAmount(input.amount ?? null);
  const replacementId = randomUUID();
  await executor
    .update(purchaseRecord)
    .set({ status: "corrected" })
    .where(and(eq(purchaseRecord.id, old.id), eq(purchaseRecord.status, "active")));
  await executor.insert(purchaseRecord).values({
    id: replacementId,
    projectId: old.projectId,
    productId: old.productId,
    quantity: validateQuantity(input.quantity),
    acquiredOn: validateDate(input.acquiredOn),
    amountMinor: amount?.amountMinor ?? null,
    currency: amount?.currency ?? null,
    retailer: normalizeRetailer(input.retailer),
    note: normalizeNotes(input.note, "Purchase note"),
    supersedesId: old.id,
    recordedBy: input.recordedBy,
  });
  return (await getPurchaseRecord(executor, replacementId)) as PurchaseRecordDto;
}

export async function voidPurchase(
  executor: DatabaseExecutor,
  purchaseId: string,
): Promise<PurchaseRecordDto> {
  const [updated] = await executor
    .update(purchaseRecord)
    .set({ status: "voided" })
    .where(and(eq(purchaseRecord.id, purchaseId), eq(purchaseRecord.status, "active")))
    .returning();
  if (!updated) throw new AppError("invalid_state", "Only an active purchase can be voided");
  return toPurchaseDto(updated);
}

export async function listPurchaseRecordsForProjects(
  executor: DatabaseExecutor,
  projectIds: string[],
): Promise<PurchaseRecordDto[]> {
  if (projectIds.length === 0) return [];
  const rows = await executor
    .select()
    .from(purchaseRecord)
    .where(inArray(purchaseRecord.projectId, projectIds))
    .orderBy(desc(purchaseRecord.createdAt));
  return rows.map(toPurchaseDto);
}
