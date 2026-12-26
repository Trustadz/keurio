import { index, integer, jsonb, pgSchema, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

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

export const source = researchSchema.table(
  "source",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    productId: text("product_id"),
    url: text("url").notNull(),
    title: text("title"),
    publisher: text("publisher"),
    retrievedAt: timestamp("retrieved_at", { withTimezone: true }),
    note: text("note"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("research_source_project_idx").on(table.projectId),
    index("research_source_product_idx").on(table.productId),
    index("research_source_created_by_idx").on(table.createdBy),
  ],
);

export const specEquivalence = researchSchema.table(
  "spec_equivalence",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    label: text("label").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("research_spec_equivalence_project_idx").on(table.projectId)],
);

export const specField = researchSchema.table(
  "spec_field",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    label: text("label").notNull(),
    equivalenceId: text("equivalence_id"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("research_spec_field_project_label_idx").on(table.projectId, table.label),
    index("research_spec_field_project_idx").on(table.projectId),
    index("research_spec_field_equivalence_idx").on(table.equivalenceId),
    index("research_spec_field_created_by_idx").on(table.createdBy),
  ],
);

export const specification = researchSchema.table(
  "specification",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    productId: text("product_id").notNull(),
    fieldId: text("field_id").notNull(),
    value: text("value").notNull(),
    unit: text("unit"),
    note: text("note"),
    sourceId: text("source_id"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("research_specification_project_idx").on(table.projectId),
    index("research_specification_product_idx").on(table.productId),
    index("research_specification_field_idx").on(table.fieldId),
    index("research_specification_source_idx").on(table.sourceId),
    index("research_specification_created_by_idx").on(table.createdBy),
  ],
);

export const review = researchSchema.table(
  "review",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    productId: text("product_id"),
    sourceId: text("source_id").notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    observations: text("observations"),
    limitations: text("limitations"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("research_review_project_idx").on(table.projectId),
    index("research_review_product_idx").on(table.productId),
    index("research_review_source_idx").on(table.sourceId),
    index("research_review_created_by_idx").on(table.createdBy),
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

export const proposal = researchSchema.table(
  "proposal",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    productId: text("product_id"),
    kind: text("kind", { enum: ["candidate", "qualification", "finding"] }).notNull(),
    status: text("status", { enum: ["pending", "accepted", "dismissed"] })
      .notNull()
      .default("pending"),
    title: text("title").notNull(),
    rationale: text("rationale"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    sourceId: text("source_id"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    reviewedBy: text("reviewed_by"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note"),
    acceptedEntityType: text("accepted_entity_type"),
    acceptedEntityId: text("accepted_entity_id"),
  },
  (table) => [
    index("research_proposal_project_idx").on(table.projectId, table.status),
    index("research_proposal_product_idx").on(table.productId),
    index("research_proposal_created_by_idx").on(table.createdBy),
    index("research_proposal_reviewed_by_idx").on(table.reviewedBy),
    index("research_proposal_source_idx").on(table.sourceId),
  ],
);
