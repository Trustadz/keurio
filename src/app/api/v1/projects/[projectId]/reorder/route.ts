import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { reorderProject } from "@/application/projects";
import { projectReorderSchema } from "../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      const { projectId } = await context.params;
      const body = await parseJsonBody(request, projectReorderSchema);
      await reorderProject(actor, projectId, body.targetProjectId, body.position);
      return null;
    },
    { status: 204 },
  );
}
