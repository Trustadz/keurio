import { handleApi, parseJsonBody } from "@/app/api/_lib/http";
import { submitProposal } from "@/application/research";
import { proposalCreateSchema } from "@/app/api/v1/schemas";
import { requireAgentActor } from "../../../../_lib/http";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(async () => {
    const actor = await requireAgentActor(request);
    const { projectId } = await context.params;
    const body = await parseJsonBody(request, proposalCreateSchema);
    return submitProposal(actor, projectId, body);
  });
}
