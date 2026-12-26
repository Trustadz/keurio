import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import { AppError } from "@/shared/errors";
import { type Permission, isPermission } from "./roles";
import { agentToken, principal } from "./schema";

export interface AgentTokenDto {
  id: string;
  principalId: string;
  name: string;
  scopes: Permission[];
  createdAt: Date;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

export interface AgentIdentityDto {
  id: string;
  name: string;
  createdAt: Date;
  tokens: AgentTokenDto[];
}

export interface AgentTokenWithPrincipal {
  token: AgentTokenDto;
  principal: { id: string; displayName: string; createdAt: Date };
}

export interface AgentPrincipalRef {
  id: string;
  name: string;
}

function toTokenDto(row: typeof agentToken.$inferSelect): AgentTokenDto {
  return {
    id: row.id,
    principalId: row.principalId,
    name: row.name,
    scopes: row.scopes,
    createdAt: row.createdAt,
    revokedAt: row.revokedAt,
    lastUsedAt: row.lastUsedAt,
  };
}

export function hashAgentToken(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

function generateAgentToken(): string {
  return `keari_agent_${randomBytes(32).toString("base64url")}`;
}

function validateScopes(scopes: string[]): Permission[] {
  const unique = [...new Set(scopes)];
  if (unique.length === 0) throw new AppError("validation", "Choose at least one scope");
  if (unique.some((scope) => !isPermission(scope))) {
    throw new AppError("validation", "Unknown permission scope");
  }
  return unique as Permission[];
}

export async function createAgent(
  executor: DatabaseExecutor,
  input: { name: string; tokenName: string; scopes: string[]; createdBy: string },
): Promise<{ agent: AgentIdentityDto; token: string }> {
  const name = input.name.trim();
  const tokenName = input.tokenName.trim();
  if (!name) throw new AppError("validation", "Agent name is required");
  if (name.length > 120) throw new AppError("validation", "Agent name is too long");
  if (!tokenName) throw new AppError("validation", "Token name is required");
  if (tokenName.length > 120) throw new AppError("validation", "Token name is too long");
  const scopes = validateScopes(input.scopes);

  const principalId = randomUUID();
  const tokenId = randomUUID();
  const secret = generateAgentToken();
  await executor.insert(principal).values({
    id: principalId,
    kind: "agent",
    displayName: name,
  });
  await executor.insert(agentToken).values({
    id: tokenId,
    principalId,
    name: tokenName,
    tokenHash: hashAgentToken(secret),
    scopes,
    createdBy: input.createdBy,
  });
  const [agentRow] = await executor
    .select()
    .from(principal)
    .where(eq(principal.id, principalId))
    .limit(1);
  const [tokenRow] = await executor
    .select()
    .from(agentToken)
    .where(eq(agentToken.id, tokenId))
    .limit(1);
  if (!agentRow || !tokenRow) throw new Error("Agent could not be loaded");
  return {
    agent: {
      id: agentRow.id,
      name: agentRow.displayName,
      createdAt: agentRow.createdAt,
      tokens: [toTokenDto(tokenRow)],
    },
    token: secret,
  };
}

export async function listAgents(executor: DatabaseExecutor): Promise<AgentIdentityDto[]> {
  const agents = await executor
    .select()
    .from(principal)
    .where(eq(principal.kind, "agent"))
    .orderBy(asc(principal.displayName));
  if (agents.length === 0) return [];
  const tokens = await executor
    .select()
    .from(agentToken)
    .where(
      inArray(
        agentToken.principalId,
        agents.map((agent) => agent.id),
      ),
    )
    .orderBy(asc(agentToken.createdAt));
  const byPrincipal = new Map<string, AgentTokenDto[]>();
  for (const token of tokens) {
    const list = byPrincipal.get(token.principalId) ?? [];
    list.push(toTokenDto(token));
    byPrincipal.set(token.principalId, list);
  }
  return agents.map((agent) => ({
    id: agent.id,
    name: agent.displayName,
    createdAt: agent.createdAt,
    tokens: byPrincipal.get(agent.id) ?? [],
  }));
}

export async function revokeAgentToken(
  executor: DatabaseExecutor,
  tokenId: string,
): Promise<AgentTokenDto> {
  const [before] = await executor
    .select()
    .from(agentToken)
    .where(eq(agentToken.id, tokenId))
    .limit(1);
  if (!before) throw new AppError("not_found", "Agent token not found");
  if (before.revokedAt) return toTokenDto(before);
  const [updated] = await executor
    .update(agentToken)
    .set({ revokedAt: new Date() })
    .where(eq(agentToken.id, tokenId))
    .returning();
  if (!updated) throw new AppError("not_found", "Agent token not found");
  return toTokenDto(updated);
}

export async function authenticateAgentToken(
  executor: DatabaseExecutor,
  secret: string,
): Promise<AgentTokenWithPrincipal | null> {
  const [row] = await executor
    .select({ token: agentToken, agent: principal })
    .from(agentToken)
    .innerJoin(principal, eq(agentToken.principalId, principal.id))
    .where(
      and(
        eq(agentToken.tokenHash, hashAgentToken(secret)),
        isNull(agentToken.revokedAt),
        eq(principal.kind, "agent"),
      ),
    )
    .limit(1);
  if (!row) return null;
  return {
    token: toTokenDto(row.token),
    principal: {
      id: row.agent.id,
      displayName: row.agent.displayName,
      createdAt: row.agent.createdAt,
    },
  };
}

export async function touchAgentToken(executor: DatabaseExecutor, tokenId: string): Promise<void> {
  await executor.update(agentToken).set({ lastUsedAt: new Date() }).where(eq(agentToken.id, tokenId));
}

export async function listEnabledAgents(
  executor: DatabaseExecutor,
  excludeIds: string[] = [],
): Promise<AgentPrincipalRef[]> {
  const rows = await executor
    .select({ id: principal.id, name: principal.displayName })
    .from(principal)
    .where(eq(principal.kind, "agent"))
    .orderBy(asc(principal.displayName));
  const excluded = new Set(excludeIds);
  return rows.filter((row) => !excluded.has(row.id));
}
