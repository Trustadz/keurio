import { createMcpHandler } from "@modelcontextprotocol/server";
import { requireAgentActor } from "@/app/api/agent/_lib/http";
import { createKeariMcpServer } from "./server";
import { AppError } from "@/shared/errors";

export const dynamic = "force-dynamic";

async function handle(request: Request): Promise<Response> {
  let actor;
  try {
    actor = await requireAgentActor(request);
  } catch (error) {
    if (error instanceof AppError) {
      return new Response(
        JSON.stringify({ error: { code: error.code, message: error.message } }),
        {
          status: 401,
          headers: {
            "content-type": "application/json",
            "www-authenticate": "Bearer",
          },
        },
      );
    }
    throw error;
  }
  const handler = createMcpHandler(() => createKeariMcpServer(actor));
  return handler.fetch(request);
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
