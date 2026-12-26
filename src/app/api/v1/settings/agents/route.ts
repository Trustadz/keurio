import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { createAgent, listAgents } from "@/application/agents";
import { agentCreateSchema } from "../../schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    return listAgents(actor);
  });
}

export async function POST(request: Request) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const body = await parseJsonBody(request, agentCreateSchema);
    return createAgent(actor, body);
  });
}
