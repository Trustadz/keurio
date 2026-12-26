import { bigint, index, pgSchema, text, timestamp } from "drizzle-orm/pg-core";

export const productsSchema = pgSchema("products");

export const product = productsSchema.table(
  "product",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    name: text("name").notNull(),
    brand: text("brand"),
    model: text("model"),
    variant: text("variant"),
    description: text("description"),
    sourceUrl: text("source_url"),
    imageUrl: text("image_url"),
    imageAssetId: text("image_asset_id"),
    status: text("status", {
      enum: ["candidate", "shortlisted", "selected", "rejected"],
    })
      .notNull()
      .default("candidate"),
    targetPriceAmountMinor: bigint("target_price_amount_minor", { mode: "number" }),
    targetPriceCurrency: text("target_price_currency"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("product_project_idx").on(table.projectId),
    index("product_status_idx").on(table.status),
    index("product_created_by_idx").on(table.createdBy),
  ],
);
