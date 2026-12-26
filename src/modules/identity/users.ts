import { randomUUID } from "node:crypto";
import { and, asc, count, eq, isNull, ne } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import { AppError } from "@/shared/errors";
import { type EnrollmentPurpose, issueEnrollmentToken, revokeActiveEnrollmentTokens } from "./enrollment";
import { account, passkey, principal, session, user } from "./schema";
import { type AppRole, isAppRole } from "./roles";

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  emailVerified: boolean;
  image: string | null;
  disabledAt: Date | null;
  createdAt: Date;
}

function toUserDto(row: typeof user.$inferSelect): UserDto {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    emailVerified: row.emailVerified,
    image: row.image,
    disabledAt: row.disabledAt,
    createdAt: row.createdAt,
  };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function countUsers(executor: DatabaseExecutor): Promise<number> {
  const [row] = await executor.select({ count: count() }).from(user);
  return row?.count ?? 0;
}

export async function listUsers(executor: DatabaseExecutor): Promise<UserDto[]> {
  const rows = await executor.select().from(user).orderBy(asc(user.name));
  return rows.map(toUserDto);
}

export async function getUserById(
  executor: DatabaseExecutor,
  userId: string,
): Promise<UserDto | null> {
  const [row] = await executor.select().from(user).where(eq(user.id, userId)).limit(1);
  return row ? toUserDto(row) : null;
}

export interface PrincipalDto {
  id: string;
  kind: "human" | "agent" | "system";
  displayName: string;
}

export async function getPrincipal(
  executor: DatabaseExecutor,
  principalId: string,
): Promise<PrincipalDto | null> {
  const [row] = await executor
    .select()
    .from(principal)
    .where(eq(principal.id, principalId))
    .limit(1);
  return row
    ? { id: row.id, kind: row.kind, displayName: row.displayName }
    : null;
}

export async function getUserByEmail(
  executor: DatabaseExecutor,
  email: string,
): Promise<UserDto | null> {
  const [row] = await executor
    .select()
    .from(user)
    .where(eq(user.email, normalizeEmail(email)))
    .limit(1);
  return row ? toUserDto(row) : null;
}

export async function createUser(
  executor: DatabaseExecutor,
  input: {
    name: string;
    email: string;
    role: AppRole;
    image?: string | null;
  },
): Promise<UserDto> {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  if (!name) throw new AppError("validation", "Name is required");
  if (!email) throw new AppError("validation", "Email is required");
  if (!isAppRole(input.role)) throw new AppError("validation", "Unknown app role");

  const [existing] = await executor
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);
  if (existing) throw new AppError("conflict", "An account with that email already exists");

  const id = randomUUID();
  await executor.insert(user).values({
    id,
    name,
    email,
    emailVerified: true,
    image: input.image ?? null,
    role: input.role,
  });
  await executor.insert(principal).values({
    id,
    kind: "human",
    displayName: name,
  });

  const created = await getUserById(executor, id);
  if (!created) throw new AppError("not_found", "User not found after creation");
  return created;
}

export async function updateUserName(
  executor: DatabaseExecutor,
  userId: string,
  name: string,
): Promise<UserDto> {
  const trimmed = name.trim();
  if (!trimmed) throw new AppError("validation", "Name is required");
  const [updated] = await executor
    .update(user)
    .set({ name: trimmed })
    .where(eq(user.id, userId))
    .returning();
  if (!updated) throw new AppError("not_found", "User not found");
  await executor.update(principal).set({ displayName: trimmed }).where(eq(principal.id, userId));
  return toUserDto(updated);
}

export async function updateUserEmail(
  executor: DatabaseExecutor,
  userId: string,
  email: string,
): Promise<UserDto> {
  const normalized = normalizeEmail(email);
  if (!normalized) throw new AppError("validation", "Email is required");
  const [existing] = await executor
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.email, normalized), ne(user.id, userId)))
    .limit(1);
  if (existing) throw new AppError("conflict", "An account with that email already exists");
  const [updated] = await executor
    .update(user)
    .set({ email: normalized })
    .where(eq(user.id, userId))
    .returning();
  if (!updated) throw new AppError("not_found", "User not found");
  return toUserDto(updated);
}

async function enabledAdminCount(executor: DatabaseExecutor, excludeUserId?: string): Promise<number> {
  const condition = excludeUserId
    ? and(eq(user.role, "admin"), isNull(user.disabledAt), ne(user.id, excludeUserId))
    : and(eq(user.role, "admin"), isNull(user.disabledAt));
  const [row] = await executor.select({ count: count() }).from(user).where(condition);
  return row?.count ?? 0;
}

export async function setUserAppRole(
  executor: DatabaseExecutor,
  userId: string,
  role: AppRole,
): Promise<UserDto> {
  if (!isAppRole(role)) throw new AppError("validation", "Unknown app role");
  const target = await getUserById(executor, userId);
  if (!target) throw new AppError("not_found", "User not found");
  if (target.role === "admin" && role !== "admin") {
    const remaining = await enabledAdminCount(executor, userId);
    if (remaining === 0) throw new AppError("invalid_state", "Keari needs at least one enabled admin");
  }
  const [updated] = await executor
    .update(user)
    .set({ role })
    .where(eq(user.id, userId))
    .returning();
  if (!updated) throw new AppError("not_found", "User not found");
  return toUserDto(updated);
}

export async function setUserDisabled(
  executor: DatabaseExecutor,
  userId: string,
  disabled: boolean,
): Promise<UserDto> {
  const target = await getUserById(executor, userId);
  if (!target) throw new AppError("not_found", "User not found");
  if (disabled && target.role === "admin") {
    const remaining = await enabledAdminCount(executor, userId);
    if (remaining === 0) throw new AppError("invalid_state", "Keari needs at least one enabled admin");
  }
  const [updated] = await executor
    .update(user)
    .set({ disabledAt: disabled ? new Date() : null })
    .where(eq(user.id, userId))
    .returning();
  if (!updated) throw new AppError("not_found", "User not found");
  if (disabled) {
    await executor.delete(session).where(eq(session.userId, userId));
    await revokeActiveEnrollmentTokens(executor, userId);
  }
  return toUserDto(updated);
}

export async function revokeUserSessions(
  executor: DatabaseExecutor,
  userId: string,
): Promise<void> {
  await executor.delete(session).where(eq(session.userId, userId));
}

export async function listUserPasskeys(executor: DatabaseExecutor, userId: string) {
  return executor
    .select({
      id: passkey.id,
      name: passkey.name,
      aaguid: passkey.aaguid,
      createdAt: passkey.createdAt,
      deviceType: passkey.deviceType,
      backedUp: passkey.backedUp,
    })
    .from(passkey)
    .where(eq(passkey.userId, userId))
    .orderBy(asc(passkey.createdAt));
}

export async function revokeUserPasskeys(
  executor: DatabaseExecutor,
  userId: string,
): Promise<void> {
  await executor.delete(passkey).where(eq(passkey.userId, userId));
}

export async function removeUserPasskey(
  executor: DatabaseExecutor,
  userId: string,
  passkeyId: string,
): Promise<void> {
  const [target] = await executor
    .select({ id: passkey.id })
    .from(passkey)
    .where(and(eq(passkey.id, passkeyId), eq(passkey.userId, userId)))
    .limit(1);
  if (!target) throw new AppError("not_found", "Passkey not found");

  const [remaining] = await executor
    .select({ count: count() })
    .from(passkey)
    .where(and(eq(passkey.userId, userId), ne(passkey.id, passkeyId)));
  const [linkedOidc] = await executor
    .select({ count: count() })
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, "pocketid")));

  if ((remaining?.count ?? 0) === 0 && (linkedOidc?.count ?? 0) === 0) {
    throw new AppError(
      "invalid_state",
      "This is the last sign-in method. Add another passkey or connect PocketID first.",
    );
  }
  await executor
    .delete(passkey)
    .where(and(eq(passkey.id, passkeyId), eq(passkey.userId, userId)));
}

export async function countEnabledAdmins(executor: DatabaseExecutor): Promise<number> {
  return enabledAdminCount(executor);
}

export async function issueEnrollmentLinkForUser(
  executor: DatabaseExecutor,
  input: {
    userId: string;
    purpose: EnrollmentPurpose;
    createdBy: string | null;
    ttlMinutes?: number;
  },
) {
  const target = await getUserById(executor, input.userId);
  if (!target) throw new AppError("not_found", "User not found");
  if (target.disabledAt) throw new AppError("invalid_state", "That account is disabled");
  return issueEnrollmentToken(executor, input);
}

