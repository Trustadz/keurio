import { handleApi, parseJsonBody } from "@/app/api/_lib/http";
import { addSpecification } from "@/application/research";
import { specificationCreateSchema } from "@/app/api/v1/schemas";
import { requireAgentActor } from "../../../../_lib/http";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(async () => {
    const actor = await requireAgentActor(request);
    const { projectId } = await context.params;
    const body = await parseJsonBody(request, specificationCreateSchema);
    return addSpecification(actor, projectId, body);
  });
}
