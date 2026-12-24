import { handleApi, requireActor } from "@/app/api/_lib/http";
import { getCommentRevisions } from "@/application/projects";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ commentId: string }> };

export async function GET(request: Request, context: Context) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    const { commentId } = await context.params;
    return getCommentRevisions(actor, commentId);
  });
}
