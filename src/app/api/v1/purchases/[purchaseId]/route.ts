import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { correctPurchase } from "@/application/purchases";
import { purchaseCorrectionSchema } from "../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ purchaseId: string }> };

export async function PATCH(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { purchaseId } = await context.params;
    const body = await parseJsonBody(request, purchaseCorrectionSchema);
    return correctPurchase(actor, purchaseId, body);
  });
}
