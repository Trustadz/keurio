import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { editComment } from "@/application/projects";
import { commentEditSchema } from "../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ commentId: string }> };

export async function PATCH(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { commentId } = await context.params;
    const body = await parseJsonBody(request, commentEditSchema);
    return editComment(actor, commentId, body.body);
  });
}
