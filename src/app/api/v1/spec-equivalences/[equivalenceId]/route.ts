import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { renameSpecEquivalence } from "@/application/research";
import { specEquivalenceRenameSchema } from "../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ equivalenceId: string }> };

export async function PATCH(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { equivalenceId } = await context.params;
    const body = await parseJsonBody(request, specEquivalenceRenameSchema);
    return renameSpecEquivalence(actor, equivalenceId, body.label);
  });
}
