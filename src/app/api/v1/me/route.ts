import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { getUser, listPasskeys, updateUserName } from "@/application/identity";
import { ownProfileSchema } from "../schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    return {
      user: await getUser(actor, actor.id),
      passkeys: await listPasskeys(actor, actor.id),
    };
  });
}

export async function PATCH(request: Request) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const body = await parseJsonBody(request, ownProfileSchema);
    return updateUserName(actor, actor.id, body.name);
  });
}
