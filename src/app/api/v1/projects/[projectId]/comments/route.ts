import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { addComment } from "@/application/projects";
import { commentCreateSchema } from "../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      const { projectId } = await context.params;
      const body = await parseJsonBody(request, commentCreateSchema);
      return addComment(actor, { projectId, productId: body.productId, body: body.body });
    },
    { status: 201 },
  );
}
