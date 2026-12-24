import { handleApi, requireActor } from "@/app/api/_lib/http";
import { getActivityFeed } from "@/application/projects";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    const url = new URL(request.url);
    const limitParam = Number(url.searchParams.get("limit") ?? "100");
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 200) : 100;
    return getActivityFeed(actor, limit);
  });
}
