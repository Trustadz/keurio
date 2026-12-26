import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { archiveReview, changeReview } from "@/application/research";
import { reviewUpdateSchema } from "../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ reviewId: string }> };

export async function PATCH(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { reviewId } = await context.params;
    const body = await parseJsonBody(request, reviewUpdateSchema);
    return changeReview(actor, reviewId, body);
  });
}

export async function DELETE(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { reviewId } = await context.params;
    return archiveReview(actor, reviewId);
  });
}
