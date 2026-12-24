import {
  type AnyPgColumn,
  bigint,
  date,
  index,
  integer,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const purchasesSchema = pgSchema("purchases");

export const wishlistIntent = purchasesSchema.table(
  "wishlist_intent",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    preference: text("preference", {
      enum: ["exact", "alternatives", "still_deciding"],
    })
      .notNull()
      .default("still_deciding"),
    notes: text("notes"),
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [uniqueIndex("wishlist_intent_project_idx").on(table.projectId)],
);

export const purchaseRecord = purchasesSchema.table(
  "purchase_record",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    productId: text("product_id").notNull(),
    quantity: integer("quantity").notNull().default(1),
    acquiredOn: date("acquired_on", { mode: "string" }).notNull(),
    amountMinor: bigint("amount_minor", { mode: "number" }),
    currency: text("currency"),
    retailer: text("retailer"),
    note: text("note"),
    status: text("status", { enum: ["active", "corrected", "voided"] })
      .notNull()
      .default("active"),
    supersedesId: text("supersedes_id").references((): AnyPgColumn => purchaseRecord.id, {
      onDelete: "restrict",
    }),
    recordedBy: text("recorded_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("purchase_project_idx").on(table.projectId),
    index("purchase_product_idx").on(table.productId),
    index("purchase_status_idx").on(table.status),
    uniqueIndex("purchase_supersedes_idx").on(table.supersedesId),
  ],
);
