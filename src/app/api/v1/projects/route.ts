import { handleApi, parseJsonBody, requireActor, assertSameOrigin } from "@/app/api/_lib/http";
import { captureProject, listProjects } from "@/application/projects";
import { AppError } from "@/shared/errors";
import { projectCaptureSchema } from "../schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    const url = new URL(request.url);
    const scope = url.searchParams.get("scope") ?? "active";
    if (scope !== "active" && scope !== "archived" && scope !== "all") {
      throw new AppError("validation", "Unknown project scope");
    }
    return listProjects(actor, { scope, q: url.searchParams.get("q") ?? undefined });
  });
}

export async function POST(request: Request) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      const body = await parseJsonBody(request, projectCaptureSchema);
      return captureProject(actor, body);
    },
    { status: 201 },
  );
}
