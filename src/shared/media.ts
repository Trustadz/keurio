export function projectImageUrl(projectId: string, assetId: string | null | undefined): string | null {
  return assetId ? `/api/v1/projects/${projectId}/image?v=${encodeURIComponent(assetId)}` : null;
}

export function productImageUrl(
  projectId: string,
  productId: string,
  assetId: string | null | undefined,
): string | null {
  return assetId
    ? `/api/v1/projects/${projectId}/products/${productId}/image?v=${encodeURIComponent(assetId)}`
    : null;
}

export function uploadedImageUrl(assetId: string): string {
  return `/api/v1/media/${assetId}`;
}
