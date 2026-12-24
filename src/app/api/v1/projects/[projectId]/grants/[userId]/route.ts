import { assertSameOrigin, handleApi, requireActor } from "@/app/api/_lib/http";
import { revokeProjectAccess } from "@/application/projects";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string; userId: string }> };

export async function DELETE(request: Request, context: Context) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      const { projectId, userId } = await context.params;
      const url = new URL(request.url);
      await revokeProjectAccess(actor, projectId, userId, url.searchParams.get("reason"));
      return null;
    },
    { status: 204 },
  );
}
