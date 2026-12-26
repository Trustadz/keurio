import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { moveRequirement } from "@/application/research";
import { requirementMoveSchema } from "../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ requirementId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { requirementId } = await context.params;
    const body = await parseJsonBody(request, requirementMoveSchema);
    await moveRequirement(actor, requirementId, body.direction);
    return { moved: true };
  });
}
