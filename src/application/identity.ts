import { z } from "zod";
import { db } from "@/platform/db";
import { env } from "@/platform/env";
import {
  type EnrollmentPurpose,
  type PasskeyRegisteredEvent,
  type UserDto,
  countUsers,
  createUser as createIdentityUser,
  findValidEnrollmentToken,
  getUserByEmail,
  getUserById,
  issueEnrollmentLinkForUser,
  listUserPasskeys,
  listUsers as listIdentityUsers,
  removeUserPasskey,
  revokeUserPasskeys,
  revokeUserSessions,
  setUserAppRole,
  setUserDisabled as setIdentityUserDisabled,
  updateUserEmail as updateIdentityUserEmail,
  updateUserName as updateIdentityUserName,
  type AppRole,
} from "@/modules/identity/public";
import {
  recordAuditEvent,
} from "@/modules/activity/public";
import { AppError } from "@/shared/errors";
import {
  actorFromUser,
  actorRef,
  requireAppAdmin,
  requireSelfOrAdmin,
  systemActor,
  type ApplicationActor,
} from "./actor";

const emailSchema = z.email();

function assertName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new AppError("validation", "Name is required");
  if (trimmed.length > 120) throw new AppError("validation", "Name is too long");
  return trimmed;
}

function assertEmail(email: string): string {
  const parsed = emailSchema.safeParse(email.trim().toLowerCase());
  if (!parsed.success) throw new AppError("validation", "Enter a valid email address");
  return parsed.data;
}

function auditActor(actor: ApplicationActor) {
  return actorRef(actor);
}

export async function getPublicInstanceInfo() {
  const userCount = await countUsers(db);
  return {
    hasAccounts: userCount > 0,
    oidcEnabled: env.pocketId !== null,
  };
}

export function getInstanceInfo() {
  return {
    appUrl: env.appUrl,
    hostname: env.appHostname,
    timezone: env.timezone,
    defaultCurrency: env.defaultCurrency,
    oidc: env.pocketId
      ? {
          issuer: env.pocketId.issuer,
          callbackUrl: `${env.appUrl}/api/auth/callback/pocketid`,
        }
      : null,
  };
}

export async function listUsers(actor: ApplicationActor): Promise<UserDto[]> {
  requireAppAdmin(actor);
  return listIdentityUsers(db);
}

export async function getUser(actor: ApplicationActor, userId: string): Promise<UserDto | null> {
  requireSelfOrAdmin(actor, userId);
  return getUserById(db, userId);
}

export async function findUserByEmail(actor: ApplicationActor, email: string) {
  requireAppAdmin(actor);
  return getUserByEmail(db, assertEmail(email));
}

export async function createUser(
  actor: ApplicationActor,
  input: { name: string; email: string; role: AppRole },
): Promise<UserDto> {
  requireAppAdmin(actor);
  const name = assertName(input.name);
  const email = assertEmail(input.email);

  return db.transaction(async (tx) => {
    const created = await createIdentityUser(tx, { name, email, role: input.role });
    await recordAuditEvent(tx, {
      eventType: "user.created",
      scopeType: "user",
      targetType: "user",
      targetId: created.id,
      actor: auditActor(actor),
      newValues: { name: created.name, email: created.email, role: created.role },
    });
    return created;
  });
}

export async function updateUserName(
  actor: ApplicationActor,
  userId: string,
  name: string,
): Promise<UserDto> {
  requireSelfOrAdmin(actor, userId);
  const trimmed = assertName(name);
  return db.transaction(async (tx) => {
    const before = await getUserById(tx, userId);
    if (!before) throw new AppError("not_found", "User not found");
    if (before.name === trimmed) return before;
    const updated = await updateIdentityUserName(tx, userId, trimmed);
    await recordAuditEvent(tx, {
      eventType: "user.updated",
      scopeType: "user",
      targetType: "user",
      targetId: userId,
      actor: auditActor(actor),
      previousValues: { name: before.name },
      newValues: { name: updated.name },
    });
    return updated;
  });
}

export async function updateUserEmail(
  actor: ApplicationActor,
  userId: string,
  email: string,
): Promise<UserDto> {
  requireAppAdmin(actor);
  const normalized = assertEmail(email);
  return db.transaction(async (tx) => {
    const before = await getUserById(tx, userId);
    if (!before) throw new AppError("not_found", "User not found");
    if (before.email === normalized) return before;
    const updated = await updateIdentityUserEmail(tx, userId, normalized);
    await recordAuditEvent(tx, {
      eventType: "user.updated",
      scopeType: "user",
      targetType: "user",
      targetId: userId,
      actor: auditActor(actor),
      previousValues: { email: before.email },
      newValues: { email: updated.email },
    });
    return updated;
  });
}

export async function setUserRole(
  actor: ApplicationActor,
  userId: string,
  role: AppRole,
): Promise<UserDto> {
  requireAppAdmin(actor);
  return db.transaction(async (tx) => {
    const before = await getUserById(tx, userId);
    if (!before) throw new AppError("not_found", "User not found");
    if (before.role === role) return before;
    const updated = await setUserAppRole(tx, userId, role);
    await recordAuditEvent(tx, {
      eventType: "user.role_changed",
      scopeType: "user",
      targetType: "user",
      targetId: userId,
      actor: auditActor(actor),
      previousValues: { role: before.role },
      newValues: { role: updated.role },
    });
    return updated;
  });
}

export async function setUserDisabled(
  actor: ApplicationActor,
  userId: string,
  disabled: boolean,
): Promise<UserDto> {
  requireAppAdmin(actor);
  return db.transaction(async (tx) => {
    const before = await getUserById(tx, userId);
    if (!before) throw new AppError("not_found", "User not found");
    if (Boolean(before.disabledAt) === disabled) return before;
    const updated = await setIdentityUserDisabled(tx, userId, disabled);
    await recordAuditEvent(tx, {
      eventType: disabled ? "user.disabled" : "user.enabled",
      scopeType: "user",
      targetType: "user",
      targetId: userId,
      actor: auditActor(actor),
    });
    return updated;
  });
}

export async function issueEnrollment(
  actor: ApplicationActor,
  userId: string,
  purpose: Exclude<EnrollmentPurpose, "bootstrap"> = "recovery",
) {
  requireAppAdmin(actor);
  return db.transaction(async (tx) => {
    const link = await issueEnrollmentLinkForUser(tx, {
      userId,
      purpose,
      createdBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "identity.enrollment_issued",
      scopeType: "user",
      targetType: "user",
      targetId: userId,
      actor: auditActor(actor),
      newValues: { purpose: link.purpose, expiresAt: link.expiresAt.toISOString() },
    });
    return link;
  });
}

export async function revokeUserSessionsForAdmin(
  actor: ApplicationActor,
  userId: string,
): Promise<void> {
  requireAppAdmin(actor);
  await db.transaction(async (tx) => {
    const target = await getUserById(tx, userId);
    if (!target) throw new AppError("not_found", "User not found");
    await revokeUserSessions(tx, userId);
    await recordAuditEvent(tx, {
      eventType: "user.sessions_revoked",
      scopeType: "user",
      targetType: "user",
      targetId: userId,
      actor: auditActor(actor),
    });
  });
}

export async function clearUserPasskeys(actor: ApplicationActor, userId: string): Promise<void> {
  requireAppAdmin(actor);
  await db.transaction(async (tx) => {
    const target = await getUserById(tx, userId);
    if (!target) throw new AppError("not_found", "User not found");
    await revokeUserPasskeys(tx, userId);
    await recordAuditEvent(tx, {
      eventType: "user.passkeys_revoked",
      scopeType: "user",
      targetType: "user",
      targetId: userId,
      actor: auditActor(actor),
    });
  });
}

export async function listPasskeys(actor: ApplicationActor, userId: string) {
  requireSelfOrAdmin(actor, userId);
  return listUserPasskeys(db, userId);
}

export async function removeOwnPasskey(actor: ApplicationActor, passkeyId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await removeUserPasskey(tx, actor.id, passkeyId);
    await recordAuditEvent(tx, {
      eventType: "user.passkey_removed",
      scopeType: "user",
      targetType: "user",
      targetId: actor.id,
      actor: auditActor(actor),
      newValues: { passkeyId },
    });
  });
}

export async function bootstrapFirstAdmin(input: { name: string; email: string }) {
  const actor = systemActor();
  const name = assertName(input.name);
  const email = assertEmail(input.email);

  return db.transaction(async (tx) => {
    if ((await countUsers(tx)) > 0) {
      throw new AppError(
        "invalid_state",
        "Keurio already has accounts. Use the user and enrollment commands instead.",
      );
    }
    const created = await createIdentityUser(tx, { name, email, role: "admin" });
    const link = await issueEnrollmentLinkForUser(tx, {
      userId: created.id,
      purpose: "bootstrap",
      createdBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "user.created",
      scopeType: "user",
      targetType: "user",
      targetId: created.id,
      actor: auditActor(actor),
      newValues: { name: created.name, email: created.email, role: created.role },
    });
    await recordAuditEvent(tx, {
      eventType: "identity.enrollment_issued",
      scopeType: "user",
      targetType: "user",
      targetId: created.id,
      actor: auditActor(actor),
      newValues: { purpose: link.purpose, expiresAt: link.expiresAt.toISOString() },
    });
    return { user: created, enrollment: link };
  });
}

export async function recordPasskeyRegistered(event: PasskeyRegisteredEvent): Promise<void> {
  await db.transaction(async (tx) => {
    const subject = await getUserById(tx, event.userId);
    if (!subject) return;
    const subjectActor = actorFromUser(subject);
    let initiator = null;
    if (event.initiatorId) {
      if (event.initiatorId === "system") {
        initiator = systemActor();
      } else {
        const found = await getUserById(tx, event.initiatorId);
        initiator = found ? actorFromUser(found) : null;
      }
    }
    await recordAuditEvent(tx, {
      eventType: "identity.passkey_registered",
      scopeType: "user",
      targetType: "user",
      targetId: event.userId,
      actor: auditActor(subjectActor),
      initiator: initiator ? auditActor(initiator) : null,
      newValues: {
        name: event.name,
        aaguid: event.aaguid,
        deviceType: event.deviceType,
        backedUp: event.backedUp,
        enrollmentPurpose: event.enrollmentPurpose,
      },
    });
  });
}

export async function validateEnrollmentTokenForPage(rawToken: string) {
  return findValidEnrollmentToken(rawToken);
}
