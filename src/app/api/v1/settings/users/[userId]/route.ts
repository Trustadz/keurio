import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { requireAppAdmin } from "@/application/actor";
import {
  getUser,
  setUserDisabled,
  setUserRole,
  updateUserEmail,
  updateUserName,
} from "@/application/identity";
import { userPatchSchema } from "../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ userId: string }> };

export async function GET(request: Request, context: Context) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    requireAppAdmin(actor);
    const { userId } = await context.params;
    return getUser(actor, userId);
  });
}

export async function PATCH(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    requireAppAdmin(actor);
    const { userId } = await context.params;
    const body = await parseJsonBody(request, userPatchSchema);
    if (body.name !== undefined) await updateUserName(actor, userId, body.name);
    if (body.email !== undefined) await updateUserEmail(actor, userId, body.email);
    if (body.role !== undefined) await setUserRole(actor, userId, body.role);
    if (body.disabled !== undefined) await setUserDisabled(actor, userId, body.disabled);
    return getUser(actor, userId);
  });
}
