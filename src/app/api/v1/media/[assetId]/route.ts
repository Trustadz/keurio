import { requireActor } from "@/app/api/_lib/http";
import { handleImageApi } from "@/app/api/_lib/image";
import { getUploadedImagePreview } from "@/application/media";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ assetId: string }> };

export async function GET(request: Request, context: Context) {
  return handleImageApi(async () => {
    const actor = await requireActor(request);
    const { assetId } = await context.params;
    return getUploadedImagePreview(actor, assetId);
  });
}
