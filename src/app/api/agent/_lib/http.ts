import { db } from "@/platform/db";
import { authenticateAgentToken, touchAgentToken } from "@/modules/identity/public";
import { actorFromAgent, type ApplicationActor } from "@/application/actor";
import { AppError } from "@/shared/errors";

export async function requireAgentActor(request: Request): Promise<ApplicationActor> {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) {
    throw new AppError("unauthenticated", "A bearer token is required");
  }
  const secret = header.slice("Bearer ".length).trim();
  if (!secret) throw new AppError("unauthenticated", "A bearer token is required");
  const authenticated = await authenticateAgentToken(db, secret);
  if (!authenticated) throw new AppError("unauthenticated", "Invalid or revoked token");
  await touchAgentToken(db, authenticated.token.id);
  return actorFromAgent(
    { id: authenticated.principal.id, displayName: authenticated.principal.displayName },
    authenticated.token.scopes,
  );
}
