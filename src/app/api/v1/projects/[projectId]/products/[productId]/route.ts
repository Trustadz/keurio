import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { getProductDetail, updateProductDetails } from "@/application/products";
import { productUpdateSchema } from "../../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string; productId: string }> };

export async function GET(request: Request, context: Context) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    const { projectId, productId } = await context.params;
    return getProductDetail(actor, projectId, productId);
  });
}

export async function PATCH(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { projectId, productId } = await context.params;
    const body = await parseJsonBody(request, productUpdateSchema);
    return updateProductDetails(actor, projectId, productId, body);
  });
}
