import { handleApi } from "@/app/api/_lib/http";
import { listProjects } from "@/application/projects";
import { requireAgentActor } from "../../_lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleApi(async () => {
    const actor = await requireAgentActor(request);
    return listProjects(actor, { scope: "all" });
  });
}
