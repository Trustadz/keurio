import { betterAuth, type BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { genericOAuth } from "better-auth/plugins";
import { z } from "zod";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { passkey } from "@better-auth/passkey";
import { db } from "@/platform/db";
import { env } from "@/platform/env";
import {
  consumeEnrollmentToken,
  findValidEnrollmentToken,
} from "./enrollment";
import * as authSchema from "./auth-schema";
import { getUserByEmail, getUserById } from "./users";
import { ensureTestEnvironmentUsers } from "./test-environment";

export interface PasskeyRegisteredEvent {
  userId: string;
  credentialId: string;
  name: string | null;
  aaguid: string | null;
  deviceType: string;
  backedUp: boolean;
  enrollmentTokenId: string | null;
  enrollmentPurpose: string | null;
  initiatorId: string | null;
}

export interface AuthDependencies {
  onPasskeyRegistered?: (event: PasskeyRegisteredEvent) => Promise<void>;
}

function testEnvironmentPlugin(): BetterAuthPlugin {
  return {
    id: "keurio-test-environment",
    endpoints: {
      testLogin: createAuthEndpoint(
        "/test-login",
        {
          method: "GET",
          query: z.object({
            as: z.enum(["admin", "member"]).optional(),
            next: z.string().optional(),
          }),
        },
        async (ctx) => {
          if (!env.testEnvironment) {
            throw new APIError("NOT_FOUND", { message: "Not found" });
          }

          const users = await ensureTestEnvironmentUsers();
          const target = ctx.query.as === "member" ? users.member : users.admin;
          const user = await ctx.context.internalAdapter.findUserById(target.id);
          if (!user) {
            throw new APIError("INTERNAL_SERVER_ERROR", {
              message: "Test account could not be loaded",
            });
          }
          const session = await ctx.context.internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user });

          const requested = ctx.query.next;
          const safeNext =
            requested && requested.startsWith("/") && !requested.startsWith("//") && !requested.startsWith("/api/")
              ? requested
              : "/projects";
          throw ctx.redirect(safeNext);
        },
      ),
    },
  };
}

export function createAuth(dependencies: AuthDependencies = {}) {
  const pocketId = env.pocketId;
  const plugins: BetterAuthPlugin[] = [
    passkey({
      rpName: "Keurio",
      registration: {
        requireSession: false,
        resolveUser: async ({ context }) => {
          if (!context) {
            throw new APIError("UNAUTHORIZED", {
              message: "An enrollment link is required to create a passkey.",
            });
          }
          const enrollment = await findValidEnrollmentToken(context);
          if (!enrollment) {
            throw new APIError("UNAUTHORIZED", {
              message: "This enrollment link is invalid or has expired.",
            });
          }
          return {
            id: enrollment.userId,
            name: enrollment.userEmail,
            displayName: enrollment.userName,
          };
        },
        afterVerification: async ({ ctx, verification, user, context }) => {
          let enrollmentTokenId: string | null = null;
          let enrollmentPurpose: string | null = null;
          let initiatorId: string | null = null;

          if (context) {
            const consumed = await consumeEnrollmentToken(context, user.id);
            if (!consumed) {
              throw new APIError("UNAUTHORIZED", {
                message: "This enrollment link is no longer valid.",
              });
            }
            enrollmentTokenId = consumed.id;
            enrollmentPurpose = consumed.purpose;
            initiatorId = consumed.createdBy;
          }

          await dependencies.onPasskeyRegistered?.({
            userId: user.id,
            credentialId: verification.registrationInfo?.credential.id ?? "",
            name: ctx.body.name?.trim() || "Passkey",
            aaguid: verification.registrationInfo?.aaguid ?? null,
            deviceType: verification.registrationInfo?.credentialDeviceType ?? "unknown",
            backedUp: verification.registrationInfo?.credentialBackedUp ?? false,
            enrollmentTokenId,
            enrollmentPurpose,
            initiatorId,
          });

          return { name: ctx.body.name?.trim() || "Passkey" };
        },
      },
    }),
  ];

  if (env.testEnvironment) {
    plugins.push(testEnvironmentPlugin());
  }

  if (pocketId) {
    plugins.push(
      genericOAuth({
        config: [
          {
            providerId: "pocketid",
            discoveryUrl: `${pocketId.issuer.replace(/\/+$/, "")}/.well-known/openid-configuration`,
            clientId: pocketId.clientId,
            clientSecret: pocketId.clientSecret,
            scopes: ["openid", "profile", "email"],
            disableSignUp: true,
            disableProviderLogout: true,
          },
        ],
      }),
    );
  }

  return betterAuth({
    appName: "Keurio",
    baseURL: env.appUrl,
    secret: env.betterAuthSecret,
    database: drizzleAdapter(db, {
      provider: "pg",
      schemaName: "identity",
      schema: authSchema,
    }),
    emailAndPassword: {
      enabled: false,
    },
    trustedOrigins: [env.appUrl, ...env.trustedOrigins],
    user: {
      additionalFields: {
        role: {
          type: ["user", "admin"],
          required: false,
          defaultValue: "user",
          input: false,
        },
        disabledAt: {
          type: "date",
          required: false,
          input: false,
        },
      },
      validateUserInfo: async ({ user, source }) => {
        if (source.oauth?.providerId !== "pocketid") return;
        if (!user.email) {
          return { error: "account_unavailable", errorDescription: "Account not available" };
        }
        const existing = await getUserByEmail(db, user.email);
        if (!existing || existing.disabledAt) {
          return { error: "account_unavailable", errorDescription: "Account not available" };
        }
      },
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["pocketid"],
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const account = await getUserById(db, session.userId);
            if (!account || account.disabledAt) {
              throw new APIError("FORBIDDEN", {
                message: "This account is disabled.",
              });
            }
          },
        },
      },
    },
    plugins,
  });
}

export type Auth = ReturnType<typeof createAuth>;

export const oidc = env.pocketId
  ? {
      providerId: "pocketid",
      issuer: env.pocketId.issuer,
      callbackUrl: `${env.appUrl}/api/auth/callback/pocketid`,
    }
  : null;
