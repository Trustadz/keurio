import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { setQualification } from "@/application/research";
import { qualificationSetSchema } from "../../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ requirementId: string; productId: string }> };

export async function PUT(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { requirementId, productId } = await context.params;
    const body = await parseJsonBody(request, qualificationSetSchema);
    return setQualification(actor, requirementId, productId, body);
  });
}
