import "dotenv/config";
import { z } from "zod";

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === "" ? undefined : value));

function validTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

function validCurrency(value: string): boolean {
  try {
    new Intl.NumberFormat("en", { style: "currency", currency: value }).format(0);
    return true;
  } catch {
    return false;
  }
}

const schema = z
  .object({
    APP_URL: z.url().transform((value) => value.replace(/\/+$/, "")),
    APP_HOSTNAME: optionalString,
    APP_TRUSTED_ORIGINS: optionalString,
    APP_TIMEZONE: z.string().default("Europe/Amsterdam").refine(validTimeZone, {
      message: "APP_TIMEZONE must be an IANA time zone",
    }),
    APP_DEFAULT_CURRENCY: z
      .string()
      .transform((value) => value.toUpperCase())
      .default("EUR")
      .refine(validCurrency, { message: "APP_DEFAULT_CURRENCY must be a supported currency code" }),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
    POCKETID_ISSUER: optionalString,
    POCKETID_CLIENT_ID: optionalString,
    POCKETID_CLIENT_SECRET: optionalString,
    TEST_ENVIRONMENT: z.enum(["true", "false"]).optional().default("false"),
    UPLOAD_DIR: z.string().trim().min(1).optional().default("./data/uploads"),
  })
  .superRefine((value, ctx) => {
    const pocketIdParts = [
      value.POCKETID_ISSUER,
      value.POCKETID_CLIENT_ID,
      value.POCKETID_CLIENT_SECRET,
    ];
    const configuredCount = pocketIdParts.filter(Boolean).length;
    if (configuredCount > 0 && configuredCount < 3) {
      ctx.addIssue({
        code: "custom",
        message:
          "POCKETID_ISSUER, POCKETID_CLIENT_ID and POCKETID_CLIENT_SECRET must be set together",
      });
    }
    if (value.POCKETID_ISSUER) {
      try {
        new URL(value.POCKETID_ISSUER);
      } catch {
        ctx.addIssue({ code: "custom", message: "POCKETID_ISSUER must be a URL" });
      }
    }
    if (value.POCKETID_CLIENT_ID) {
      const origins = value.APP_TRUSTED_ORIGINS?.split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
      for (const origin of origins ?? []) {
        try {
          new URL(origin);
        } catch {
          ctx.addIssue({ code: "custom", message: `Invalid trusted origin: ${origin}` });
        }
      }
    }
  });

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid Keari environment: ${details}`);
}

export const env = {
  appUrl: parsed.data.APP_URL,
  appHostname: parsed.data.APP_HOSTNAME ?? new URL(parsed.data.APP_URL).hostname,
  trustedOrigins: (parsed.data.APP_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  timezone: parsed.data.APP_TIMEZONE,
  defaultCurrency: parsed.data.APP_DEFAULT_CURRENCY,
  databaseUrl: parsed.data.DATABASE_URL,
  betterAuthSecret: parsed.data.BETTER_AUTH_SECRET,
  testEnvironment: parsed.data.TEST_ENVIRONMENT === "true",
  uploadDir: parsed.data.UPLOAD_DIR,
  pocketId: parsed.data.POCKETID_ISSUER
    ? {
        issuer: parsed.data.POCKETID_ISSUER,
        clientId: parsed.data.POCKETID_CLIENT_ID as string,
        clientSecret: parsed.data.POCKETID_CLIENT_SECRET as string,
      }
    : null,
};
