import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { updateRolePermissions } from "@/application/roles";
import { roleUpdateSchema } from "../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ role: string }> };

export async function PATCH(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { role } = await context.params;
    const body = await parseJsonBody(request, roleUpdateSchema);
    return updateRolePermissions(actor, role, body.permissions);
  });
}
