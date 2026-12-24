import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { grantProjectAccess } from "@/application/projects";
import { projectGrantSchema } from "../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      const { projectId } = await context.params;
      const body = await parseJsonBody(request, projectGrantSchema);
      await grantProjectAccess(actor, projectId, body.userId, body.role, body.reason);
      return null;
    },
    { status: 204 },
  );
}
