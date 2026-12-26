import { requireActor } from "@/app/api/_lib/http";
import { handleImageApi } from "@/app/api/_lib/image";
import { getProjectImage } from "@/application/media";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string }> };

export async function GET(request: Request, context: Context) {
  return handleImageApi(async () => {
    const actor = await requireActor(request);
    const { projectId } = await context.params;
    return getProjectImage(actor, projectId);
  });
}
