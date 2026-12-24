import { index, jsonb, pgSchema, text, timestamp } from "drizzle-orm/pg-core";

export const activitySchema = pgSchema("activity");

export const auditEvent = activitySchema.table(
  "audit_event",
  {
    id: text("id").primaryKey(),
    eventType: text("event_type").notNull(),
    scopeType: text("scope_type", {
      enum: ["project", "product", "user", "system"],
    }).notNull(),
    projectId: text("project_id"),
    productId: text("product_id"),
    targetType: text("target_type"),
    targetId: text("target_id"),
    actorId: text("actor_id").notNull(),
    actorKind: text("actor_kind", { enum: ["human", "agent", "system"] }).notNull(),
    actorName: text("actor_name").notNull(),
    initiatorId: text("initiator_id"),
    initiatorKind: text("initiator_kind", { enum: ["human", "agent", "system"] }),
    initiatorName: text("initiator_name"),
    previousValues: jsonb("previous_values"),
    newValues: jsonb("new_values"),
    reason: text("reason"),
    runId: text("run_id"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("audit_project_time_idx").on(table.projectId, table.occurredAt),
    index("audit_product_time_idx").on(table.productId, table.occurredAt),
    index("audit_actor_idx").on(table.actorId),
    index("audit_target_idx").on(table.targetType, table.targetId),
  ],
);

export const comment = activitySchema.table(
  "comment",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    productId: text("product_id"),
    authorId: text("author_id").notNull(),
    authorKind: text("author_kind", { enum: ["human", "agent", "system"] }).notNull(),
    authorName: text("author_name").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    editedAt: timestamp("edited_at", { withTimezone: true }),
  },
  (table) => [
    index("comment_project_time_idx").on(table.projectId, table.createdAt),
    index("comment_product_time_idx").on(table.productId, table.createdAt),
    index("comment_author_idx").on(table.authorId),
  ],
);

export const commentRevision = activitySchema.table(
  "comment_revision",
  {
    id: text("id").primaryKey(),
    commentId: text("comment_id")
      .notNull()
      .references(() => comment.id, { onDelete: "restrict" }),
    body: text("body").notNull(),
    editedBy: text("edited_by").notNull(),
    editedByName: text("edited_by_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("comment_revision_comment_idx").on(table.commentId, table.createdAt)],
);
