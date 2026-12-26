import { randomUUID } from "node:crypto";
import { and, asc, eq, ilike, inArray } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import { AppError } from "@/shared/errors";
import type { Money } from "@/shared/money";
import { moneyFromParts, normalizeCurrency } from "@/shared/money";
import { product } from "./schema";

export const PRODUCT_STATUSES = ["candidate", "shortlisted", "selected", "rejected"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export interface ProductDto {
  id: string;
  projectId: string;
  name: string;
  brand: string | null;
  model: string | null;
  variant: string | null;
  description: string | null;
  sourceUrl: string | null;
  imageUrl: string | null;
  imageAssetId: string | null;
  status: ProductStatus;
  targetPrice: Money | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

function toProductDto(row: typeof product.$inferSelect): ProductDto {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    brand: row.brand,
    model: row.model,
    variant: row.variant,
    description: row.description,
    sourceUrl: row.sourceUrl,
    imageUrl: row.imageUrl,
    imageAssetId: row.imageAssetId,
    status: row.status,
    targetPrice: moneyFromParts(row.targetPriceAmountMinor, row.targetPriceCurrency),
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function isProductStatus(value: string): value is ProductStatus {
  return (PRODUCT_STATUSES as readonly string[]).includes(value);
}

function normalizeOptionalText(value: string | null | undefined, field: string, max = 200): string | null {
  if (value === undefined) return null;
  if (value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) throw new AppError("validation", `${field} is too long`);
  return trimmed;
}

function normalizeOptionalUrl(value: string | null | undefined, field: string): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 2048) throw new AppError("validation", `${field} is too long`);
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError("validation", `${field} must be a valid URL`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError("validation", `${field} must use http or https`);
  }
  if (parsed.username || parsed.password) {
    throw new AppError("validation", `${field} must not contain credentials`);
  }
  return parsed.toString();
}

function validateName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new AppError("validation", "Product name is required");
  if (trimmed.length > 200) throw new AppError("validation", "Product name is too long");
  return trimmed;
}

export async function getProduct(
  executor: DatabaseExecutor,
  productId: string,
): Promise<ProductDto | null> {
  const [row] = await executor.select().from(product).where(eq(product.id, productId)).limit(1);
  return row ? toProductDto(row) : null;
}

export async function getProductInProject(
  executor: DatabaseExecutor,
  projectId: string,
  productId: string,
): Promise<ProductDto | null> {
  const [row] = await executor
    .select()
    .from(product)
    .where(and(eq(product.id, productId), eq(product.projectId, projectId)))
    .limit(1);
  return row ? toProductDto(row) : null;
}

export async function listProductsForProject(
  executor: DatabaseExecutor,
  projectId: string,
): Promise<ProductDto[]> {
  const rows = await executor
    .select()
    .from(product)
    .where(eq(product.projectId, projectId))
    .orderBy(asc(product.createdAt), asc(product.name));
  return rows.map(toProductDto);
}

export async function listProductsForProjects(
  executor: DatabaseExecutor,
  projectIds: string[],
): Promise<ProductDto[]> {
  if (projectIds.length === 0) return [];
  const rows = await executor
    .select()
    .from(product)
    .where(inArray(product.projectId, projectIds))
    .orderBy(asc(product.createdAt), asc(product.name));
  return rows.map(toProductDto);
}

export async function projectIdsWithProductMatching(
  executor: DatabaseExecutor,
  projectIds: string[],
  term: string,
): Promise<string[]> {
  if (projectIds.length === 0) return [];
  const rows = await executor
    .selectDistinct({ projectId: product.projectId })
    .from(product)
    .where(and(inArray(product.projectId, projectIds), ilike(product.name, `%${term}%`)));
  return rows.map((row) => row.projectId);
}

export async function createProduct(
  executor: DatabaseExecutor,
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
    targetPrice?: Money | null;
    createdBy: string;
  },
): Promise<ProductDto> {
  if (input.targetPrice && input.targetPrice.amountMinor < 0) {
    throw new AppError("validation", "Target price cannot be negative");
  }
  const id = randomUUID();
  await executor.insert(product).values({
    id,
    projectId: input.projectId,
    name: validateName(input.name),
    brand: normalizeOptionalText(input.brand, "Brand"),
    model: normalizeOptionalText(input.model, "Model"),
    variant: normalizeOptionalText(input.variant, "Variant"),
    description: normalizeOptionalText(input.description, "Description", 4000),
    sourceUrl: normalizeOptionalUrl(input.sourceUrl, "Source URL"),
    imageUrl: normalizeOptionalUrl(input.imageUrl, "Image URL"),
    imageAssetId: input.imageAssetId ?? null,
    targetPriceAmountMinor: input.targetPrice?.amountMinor ?? null,
    targetPriceCurrency: input.targetPrice ? normalizeCurrency(input.targetPrice.currency) : null,
    createdBy: input.createdBy,
  });
  return (await getProduct(executor, id)) as ProductDto;
}

export async function updateProduct(
  executor: DatabaseExecutor,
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
    targetPrice?: Money | null;
  },
): Promise<ProductDto> {
  const values: Partial<typeof product.$inferInsert> = {};
  if (input.name !== undefined) values.name = validateName(input.name);
  if (input.brand !== undefined) values.brand = normalizeOptionalText(input.brand, "Brand");
  if (input.model !== undefined) values.model = normalizeOptionalText(input.model, "Model");
  if (input.variant !== undefined) values.variant = normalizeOptionalText(input.variant, "Variant");
  if (input.description !== undefined) {
    values.description = normalizeOptionalText(input.description, "Description", 4000);
  }
  if (input.sourceUrl !== undefined) values.sourceUrl = normalizeOptionalUrl(input.sourceUrl, "Source URL");
  if (input.imageUrl !== undefined) values.imageUrl = normalizeOptionalUrl(input.imageUrl, "Image URL");
  if (input.imageAssetId !== undefined) values.imageAssetId = input.imageAssetId;
  if (input.targetPrice !== undefined) {
    if (input.targetPrice && input.targetPrice.amountMinor < 0) {
      throw new AppError("validation", "Target price cannot be negative");
    }
    values.targetPriceAmountMinor = input.targetPrice?.amountMinor ?? null;
    values.targetPriceCurrency = input.targetPrice
      ? normalizeCurrency(input.targetPrice.currency)
      : null;
  }

  const [updated] = await executor
    .update(product)
    .set(values)
    .where(eq(product.id, productId))
    .returning();
  if (!updated) throw new AppError("not_found", "Product not found");
  return toProductDto(updated);
}

export async function changeProductStatus(
  executor: DatabaseExecutor,
  productId: string,
  status: ProductStatus,
): Promise<ProductDto> {
  if (!isProductStatus(status)) throw new AppError("validation", "Unknown product status");
  const [updated] = await executor
    .update(product)
    .set({ status })
    .where(eq(product.id, productId))
    .returning();
  if (!updated) throw new AppError("not_found", "Product not found");
  return toProductDto(updated);
}
