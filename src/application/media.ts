import { db } from "@/platform/db";
import {
  getAsset,
  readImageFile,
  storeImage,
} from "@/modules/media/public";
import { getProductInProject } from "@/modules/products/public";
import { getProject } from "@/modules/projects/public";
import { AppError } from "@/shared/errors";
import { requireProjectPermission, type ApplicationActor } from "./actor";

export interface ImageFile {
  bytes: Uint8Array;
  contentType: string;
}

export interface UploadedImage {
  id: string;
  contentType: string;
  byteSize: number;
}

export async function uploadImage(actor: ApplicationActor, file: File): Promise<UploadedImage> {
  const asset = await storeImage(db, {
    bytes: new Uint8Array(await file.arrayBuffer()),
    originalName: file.name || null,
    uploadedBy: actor.id,
  });
  return { id: asset.id, contentType: asset.contentType, byteSize: asset.byteSize };
}

export async function getUploadedImagePreview(
  actor: ApplicationActor,
  assetId: string,
): Promise<ImageFile> {
  const asset = await getAsset(db, assetId);
  if (!asset || asset.uploadedBy !== actor.id) {
    throw new AppError("not_found", "Image not found");
  }
  return { bytes: await readImageFile(asset.storageKey), contentType: asset.contentType };
}

export async function getProjectImage(
  actor: ApplicationActor,
  projectId: string,
): Promise<ImageFile> {
  await requireProjectPermission(db, actor, projectId, "project.read");
  const project = await getProject(db, projectId);
  if (!project?.imageAssetId) throw new AppError("not_found", "Image not found");
  const asset = await getAsset(db, project.imageAssetId);
  if (!asset) throw new AppError("not_found", "Image not found");
  return { bytes: await readImageFile(asset.storageKey), contentType: asset.contentType };
}

export async function getProductImage(
  actor: ApplicationActor,
  projectId: string,
  productId: string,
): Promise<ImageFile> {
  await requireProjectPermission(db, actor, projectId, "product.read");
  const product = await getProductInProject(db, projectId, productId);
  if (!product?.imageAssetId) throw new AppError("not_found", "Image not found");
  const asset = await getAsset(db, product.imageAssetId);
  if (!asset) throw new AppError("not_found", "Image not found");
  return { bytes: await readImageFile(asset.storageKey), contentType: asset.contentType };
}
