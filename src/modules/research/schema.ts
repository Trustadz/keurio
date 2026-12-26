import { index, integer, pgSchema, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const researchSchema = pgSchema("research");

export const requirement = researchSchema.table(
  "requirement",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    text: text("text").notNull(),
    expectedValue: text("expected_value"),
    moscow: text("moscow", { enum: ["must", "should", "could", "wont"] }).notNull(),
    position: integer("position").notNull(),
    revision: integer("revision").notNull().default(1),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("research_requirement_project_idx").on(table.projectId, table.position),
    index("research_requirement_created_by_idx").on(table.createdBy),
  ],
);

export const qualification = researchSchema.table(
  "qualification",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    requirementId: text("requirement_id").notNull(),
    productId: text("product_id").notNull(),
    status: text("status", {
      enum: ["met", "partial", "not_met", "unknown"],
    }).notNull(),
    note: text("note"),
    requirementRevision: integer("requirement_revision").notNull(),
    assessedBy: text("assessed_by").notNull(),
    assessedAt: timestamp("assessed_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("research_qualification_requirement_product_idx").on(
      table.requirementId,
      table.productId,
    ),
    index("research_qualification_project_idx").on(table.projectId),
    index("research_qualification_product_idx").on(table.productId),
    index("research_qualification_assessed_by_idx").on(table.assessedBy),
  ],
);
