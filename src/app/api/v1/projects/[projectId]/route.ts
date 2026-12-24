import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { getProjectDetail, updateProjectDetails } from "@/application/projects";
import { projectUpdateSchema } from "../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string }> };

export async function GET(request: Request, context: Context) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    const { projectId } = await context.params;
    return getProjectDetail(actor, projectId);
  });
}

export async function PATCH(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { projectId } = await context.params;
    const body = await parseJsonBody(request, projectUpdateSchema);
    return updateProjectDetails(actor, projectId, body);
  });
}
