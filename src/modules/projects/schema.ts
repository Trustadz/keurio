import { bigint, index, integer, pgSchema, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const projectsSchema = pgSchema("projects");

export const project = projectsSchema.table(
  "project",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    imageAssetId: text("image_asset_id"),
    workflow: text("workflow", {
      enum: ["inbox", "backlog", "researching", "decided", "ready", "purchased"],
    })
      .notNull()
      .default("inbox"),
    rank: integer("rank").notNull(),
    budgetAmountMinor: bigint("budget_amount_minor", { mode: "number" }),
    budgetCurrency: text("budget_currency"),
    blockerNote: text("blocker_note"),
    shoppingIntent: text("shopping_intent"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    workflowChangedAt: timestamp("workflow_changed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("project_rank_idx").on(table.rank),
    index("project_workflow_idx").on(table.workflow),
    index("project_created_by_idx").on(table.createdBy),
    index("project_archived_at_idx").on(table.archivedAt),
  ],
);
