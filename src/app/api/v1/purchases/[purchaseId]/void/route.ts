import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { voidPurchase } from "@/application/purchases";
import { purchaseVoidSchema } from "../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ purchaseId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { purchaseId } = await context.params;
    const body = await parseJsonBody(request, purchaseVoidSchema);
    return voidPurchase(actor, purchaseId, body.reason);
  });
}
