import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { archiveRequirement, changeRequirement } from "@/application/research";
import { requirementUpdateSchema } from "../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ requirementId: string }> };

export async function PATCH(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { requirementId } = await context.params;
    const body = await parseJsonBody(request, requirementUpdateSchema);
    return changeRequirement(actor, requirementId, body);
  });
}

export async function DELETE(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { requirementId } = await context.params;
    return archiveRequirement(actor, requirementId);
  });
}
