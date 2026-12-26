import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import { AppError } from "@/shared/errors";
import { removeImageFile, writeImageFile } from "./storage";
import { asset } from "./schema";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const images = [
  { contentType: "image/png", extension: "png", signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { contentType: "image/jpeg", extension: "jpg", signature: [0xff, 0xd8, 0xff] },
] as const;

export interface MediaAssetDto {
  id: string;
  storageKey: string;
  contentType: string;
  byteSize: number;
  originalName: string | null;
  uploadedBy: string;
  createdAt: Date;
}

function toAssetDto(row: typeof asset.$inferSelect): MediaAssetDto {
  return row;
}

function isWebp(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  );
}

function detectImage(bytes: Uint8Array): { contentType: string; extension: string } | null {
  for (const candidate of images) {
    if (candidate.signature.every((value, index) => bytes[index] === value)) {
      return { contentType: candidate.contentType, extension: candidate.extension };
    }
  }
  return isWebp(bytes) ? { contentType: "image/webp", extension: "webp" } : null;
}

export async function getAsset(
  executor: DatabaseExecutor,
  assetId: string,
): Promise<MediaAssetDto | null> {
  const [row] = await executor.select().from(asset).where(eq(asset.id, assetId)).limit(1);
  return row ? toAssetDto(row) : null;
}

export async function storeImage(
  executor: DatabaseExecutor,
  input: { bytes: Uint8Array; originalName: string | null; uploadedBy: string },
): Promise<MediaAssetDto> {
  if (input.bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new AppError("validation", "Image must be 5 MB or smaller");
  }
  const detected = detectImage(input.bytes);
  if (!detected) {
    throw new AppError("validation", "Image must be PNG, JPEG or WebP");
  }

  const id = randomUUID();
  const storageKey = `${id}.${detected.extension}`;
  await writeImageFile(storageKey, input.bytes);
  try {
    await executor.insert(asset).values({
      id,
      storageKey,
      contentType: detected.contentType,
      byteSize: input.bytes.byteLength,
      originalName: input.originalName?.slice(0, 255) ?? null,
      uploadedBy: input.uploadedBy,
    });
  } catch (error) {
    await removeImageFile(storageKey);
    throw error;
  }
  return (await getAsset(executor, id)) as MediaAssetDto;
}
