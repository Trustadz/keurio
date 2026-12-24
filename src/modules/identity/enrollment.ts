import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { env } from "@/platform/env";
import { type DatabaseExecutor, db } from "@/platform/db";
import { enrollmentToken, user } from "./schema";

export type EnrollmentPurpose = "bootstrap" | "invite" | "recovery";

export interface IssuedEnrollmentLink {
  id: string;
  token: string;
  url: string;
  expiresAt: Date;
  purpose: EnrollmentPurpose;
  userId: string;
}

function hashEnrollmentToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function buildEnrollmentUrl(token: string): string {
  return `${env.appUrl}/enroll/${encodeURIComponent(token)}`;
}

export async function revokeActiveEnrollmentTokens(
  executor: DatabaseExecutor,
  userId: string,
): Promise<void> {
  await executor
    .update(enrollmentToken)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(enrollmentToken.userId, userId),
        isNull(enrollmentToken.usedAt),
        isNull(enrollmentToken.revokedAt),
      ),
    );
}

export async function issueEnrollmentToken(
  executor: DatabaseExecutor,
  input: {
    userId: string;
    purpose: EnrollmentPurpose;
    createdBy: string | null;
    ttlMinutes?: number;
  },
): Promise<IssuedEnrollmentLink> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (input.ttlMinutes ?? 24 * 60) * 60_000);
  const token = randomBytes(32).toString("base64url");
  const id = randomUUID();

  await revokeActiveEnrollmentTokens(executor, input.userId);
  await executor.insert(enrollmentToken).values({
    id,
    userId: input.userId,
    tokenHash: hashEnrollmentToken(token),
    purpose: input.purpose,
    createdBy: input.createdBy,
    createdAt: now,
    expiresAt,
  });

  return {
    id,
    token,
    url: buildEnrollmentUrl(token),
    expiresAt,
    purpose: input.purpose,
    userId: input.userId,
  };
}

export async function findValidEnrollmentToken(rawToken: string) {
  const [record] = await db
    .select({
      tokenId: enrollmentToken.id,
      tokenUserId: enrollmentToken.userId,
      tokenPurpose: enrollmentToken.purpose,
      tokenCreatedBy: enrollmentToken.createdBy,
      tokenExpiresAt: enrollmentToken.expiresAt,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userDisabledAt: user.disabledAt,
    })
    .from(enrollmentToken)
    .innerJoin(user, eq(user.id, enrollmentToken.userId))
    .where(
      and(
        eq(enrollmentToken.tokenHash, hashEnrollmentToken(rawToken)),
        isNull(enrollmentToken.usedAt),
        isNull(enrollmentToken.revokedAt),
        gt(enrollmentToken.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!record || record.userDisabledAt) return null;
  return record;
}

export async function consumeEnrollmentToken(
  rawToken: string,
  userId: string,
  purpose?: EnrollmentPurpose,
) {
  return db.transaction(async (tx) => {
    const [consumed] = await tx
      .update(enrollmentToken)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(enrollmentToken.tokenHash, hashEnrollmentToken(rawToken)),
          eq(enrollmentToken.userId, userId),
          isNull(enrollmentToken.usedAt),
          isNull(enrollmentToken.revokedAt),
          gt(enrollmentToken.expiresAt, new Date()),
          ...(purpose ? [eq(enrollmentToken.purpose, purpose)] : []),
        ),
      )
      .returning({
        id: enrollmentToken.id,
        userId: enrollmentToken.userId,
        purpose: enrollmentToken.purpose,
        createdBy: enrollmentToken.createdBy,
      });

    return consumed ?? null;
  });
}

export async function findEnrollmentTokenForUser(rawToken: string) {
  return findValidEnrollmentToken(rawToken);
}
