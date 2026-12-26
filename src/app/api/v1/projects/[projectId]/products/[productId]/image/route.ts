import { requireActor } from "@/app/api/_lib/http";
import { handleImageApi } from "@/app/api/_lib/image";
import { getProductImage } from "@/application/media";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string; productId: string }> };

export async function GET(request: Request, context: Context) {
  return handleImageApi(async () => {
    const actor = await requireActor(request);
    const { projectId, productId } = await context.params;
    return getProductImage(actor, projectId, productId);
  });
}
