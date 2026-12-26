import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { archiveSpecification, changeSpecification } from "@/application/research";
import { specificationUpdateSchema } from "../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ specificationId: string }> };

export async function PATCH(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { specificationId } = await context.params;
    const body = await parseJsonBody(request, specificationUpdateSchema);
    return changeSpecification(actor, specificationId, body);
  });
}

export async function DELETE(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { specificationId } = await context.params;
    return archiveSpecification(actor, specificationId);
  });
}
