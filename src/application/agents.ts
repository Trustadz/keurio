import { db } from "@/platform/db";
import { recordAuditEvent } from "@/modules/activity/public";
import {
  createAgent as createAgentModule,
  listAgents as listAgentRows,
  revokeAgentToken as revokeAgentTokenModule,
  type AgentIdentityDto,
  type AgentTokenDto,
} from "@/modules/identity/public";
import {
  actorRef,
  requireAppAdmin,
  type ApplicationActor,
} from "./actor";

export async function listAgents(actor: ApplicationActor): Promise<AgentIdentityDto[]> {
  requireAppAdmin(actor);
  return listAgentRows(db);
}

export async function createAgent(
  actor: ApplicationActor,
  input: { name: string; tokenName: string; scopes: string[] },
): Promise<{ agent: AgentIdentityDto; token: string }> {
  requireAppAdmin(actor);
  return db.transaction(async (tx) => {
    const created = await createAgentModule(tx, {
      name: input.name,
      tokenName: input.tokenName,
      scopes: input.scopes,
      createdBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "agent.created",
      scopeType: "system",
      targetType: "agent",
      targetId: created.agent.id,
      actor: actorRef(actor),
      newValues: {
        agentName: created.agent.name,
        tokenName: created.agent.tokens[0]?.name ?? input.tokenName,
        scopes: created.agent.tokens[0]?.scopes ?? input.scopes,
      },
    });
    return created;
  });
}

export async function revokeAgentToken(
  actor: ApplicationActor,
  tokenId: string,
): Promise<AgentTokenDto> {
  requireAppAdmin(actor);
  return db.transaction(async (tx) => {
    const before = await listAgentRows(tx);
    const agent = before.find((item) => item.tokens.some((token) => token.id === tokenId));
    const token = await revokeAgentTokenModule(tx, tokenId);
    await recordAuditEvent(tx, {
      eventType: "agent.token_revoked",
      scopeType: "system",
      targetType: "agent_token",
      targetId: tokenId,
      actor: actorRef(actor),
      previousValues: {
        agentName: agent?.name ?? null,
        tokenName: token.name,
        scopes: token.scopes,
      },
    });
    return token;
  });
}
