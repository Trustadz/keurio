import "server-only";
import { z } from "zod";
import { env } from "@/platform/env";
import { requireSessionUser } from "@/composition/session";
import { actorFromUser, type ApplicationActor } from "@/application/actor";
import { AppError, errorMessage, isAppError } from "@/shared/errors";

export async function requireActor(request: Request): Promise<ApplicationActor> {
  const user = await requireSessionUser(request.headers);
  return actorFromUser(user);
}

export async function parseJsonBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new AppError("validation", "Request body must be valid JSON");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new AppError("validation", first?.message ?? "Invalid request");
  }
  return parsed.data;
}

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const allowed = new Set([env.appUrl, ...env.trustedOrigins]);
  if (!origin || !allowed.has(origin)) {
    throw new AppError("forbidden", "Request origin is not trusted");
  }
}

export async function handleApi<T>(
  handler: () => Promise<T>,
  init?: { status?: number },
): Promise<Response> {
  try {
    const result = await handler();
    const status = init?.status ?? 200;
    if (status === 204) {
      const response = new Response(null, { status: 204 });
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
    const response = Response.json({ data: result }, { status });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (isAppError(error)) {
      const response = Response.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status },
      );
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
    if (error instanceof z.ZodError) {
      const response = Response.json(
        { error: { code: "validation", message: error.issues[0]?.message ?? "Invalid request" } },
        { status: 400 },
      );
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
    console.error(
      JSON.stringify({
        level: "error",
        service: "web",
        message: "Unhandled API error",
        error: errorMessage(error),
      }),
    );
    const response = Response.json(
      { error: { code: "internal", message: "Something went wrong" } },
      { status: 500 },
    );
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
}
