import { assertSameOrigin, handleApi, requireActor } from "@/app/api/_lib/http";
import { clearUserPasskeys } from "@/application/identity";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ userId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      const { userId } = await context.params;
      await clearUserPasskeys(actor, userId);
      return null;
    },
    { status: 204 },
  );
}
