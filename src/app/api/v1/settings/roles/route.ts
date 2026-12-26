import { handleApi, requireActor } from "@/app/api/_lib/http";
import { listRoles } from "@/application/roles";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    return listRoles(actor);
  });
}
