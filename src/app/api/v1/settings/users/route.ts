import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { requireAppAdmin } from "@/application/actor";
import { createUser, listUsers } from "@/application/identity";
import { userCreateSchema } from "../../schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    return listUsers(actor);
  });
}

export async function POST(request: Request) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      requireAppAdmin(actor);
      const body = await parseJsonBody(request, userCreateSchema);
      return createUser(actor, body);
    },
    { status: 201 },
  );
}
