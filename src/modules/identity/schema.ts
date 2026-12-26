import { index, jsonb, timestamp, text, uniqueIndex } from "drizzle-orm/pg-core";
import { PROJECT_ROLES, type Permission } from "./roles";
import {
  account,
  identitySchema,
  passkey,
  session,
  user,
  verification,
} from "./auth-schema";

export {
  account,
  identitySchema,
  passkey,
  session,
  user,
  verification,
};

export const principal = identitySchema.table("principal", {
  id: text("id").primaryKey(),
  kind: text("kind", { enum: ["human", "agent", "system"] }).notNull(),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const enrollmentToken = identitySchema.table(
  "enrollment_token",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    purpose: text("purpose", { enum: ["bootstrap", "invite", "recovery"] }).notNull(),
    createdBy: text("created_by").references(() => principal.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("enrollment_token_hash_idx").on(table.tokenHash),
    index("enrollment_token_user_idx").on(table.userId),
  ],
);

export const projectGrant = identitySchema.table(
  "project_grant",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    principalId: text("principal_id")
      .notNull()
      .references(() => principal.id, { onDelete: "restrict" }),
    role: text("role", {
      enum: ["owner", "contributor", "researcher", "price_monitor", "purchase_manager", "viewer"],
    }).notNull(),
    grantedBy: text("granted_by")
      .notNull()
      .references(() => principal.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("project_grant_project_principal_idx").on(table.projectId, table.principalId),
    index("project_grant_principal_idx").on(table.principalId),
  ],
);

export const agentToken = identitySchema.table(
  "agent_token",
  {
    id: text("id").primaryKey(),
    principalId: text("principal_id")
      .notNull()
      .references(() => principal.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    tokenHash: text("token_hash").notNull(),
    scopes: jsonb("scopes").$type<Permission[]>().notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => principal.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("agent_token_hash_idx").on(table.tokenHash),
    index("agent_token_principal_idx").on(table.principalId),
    index("agent_token_created_by_idx").on(table.createdBy),
  ],
);

export const projectRole = identitySchema.table("project_role", {
  role: text("role", { enum: PROJECT_ROLES }).primaryKey(),
  permissions: jsonb("permissions").$type<Permission[]>().notNull(),
  updatedBy: text("updated_by").references(() => principal.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
