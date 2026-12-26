import { assertSameOrigin, handleApi, requireActor } from "@/app/api/_lib/http";
import { revokeAgentToken } from "@/application/agents";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ tokenId: string }> };

export async function DELETE(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { tokenId } = await context.params;
    return revokeAgentToken(actor, tokenId);
  });
}
