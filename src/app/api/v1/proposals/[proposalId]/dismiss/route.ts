import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { dismissProposal } from "@/application/research";
import { proposalReviewSchema } from "../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ proposalId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { proposalId } = await context.params;
    const body = await parseJsonBody(request, proposalReviewSchema);
    return dismissProposal(actor, proposalId, body);
  });
}
