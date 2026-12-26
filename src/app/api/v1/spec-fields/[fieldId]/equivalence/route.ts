import { assertSameOrigin, handleApi, requireActor } from "@/app/api/_lib/http";
import { unlinkSpecField } from "@/application/research";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ fieldId: string }> };

export async function DELETE(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { fieldId } = await context.params;
    return unlinkSpecField(actor, fieldId);
  });
}
