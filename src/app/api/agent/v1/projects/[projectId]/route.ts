import { handleApi } from "@/app/api/_lib/http";
import { getProjectDetail } from "@/application/projects";
import { getResearchDetail } from "@/application/research";
import { requireAgentActor } from "../../../_lib/http";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string }> };

export async function GET(request: Request, context: Context) {
  return handleApi(async () => {
    const actor = await requireAgentActor(request);
    const { projectId } = await context.params;
    const project = await getProjectDetail(actor, projectId);
    const research = project.permissions["requirement.read"]
      ? await getResearchDetail(actor, projectId)
      : null;
    return { project, research };
  });
}
