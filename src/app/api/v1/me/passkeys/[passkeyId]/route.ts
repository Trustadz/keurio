import { assertSameOrigin, handleApi, requireActor } from "@/app/api/_lib/http";
import { removeOwnPasskey } from "@/application/identity";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ passkeyId: string }> };

export async function DELETE(request: Request, context: Context) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      const { passkeyId } = await context.params;
      await removeOwnPasskey(actor, passkeyId);
      return null;
    },
    { status: 204 },
  );
}
