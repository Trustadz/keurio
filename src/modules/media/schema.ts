import { index, integer, pgSchema, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const mediaSchema = pgSchema("media");

export const asset = mediaSchema.table(
  "asset",
  {
    id: text("id").primaryKey(),
    storageKey: text("storage_key").notNull(),
    contentType: text("content_type").notNull(),
    byteSize: integer("byte_size").notNull(),
    originalName: text("original_name"),
    uploadedBy: text("uploaded_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("media_asset_storage_key_idx").on(table.storageKey),
    index("media_asset_uploaded_by_idx").on(table.uploadedBy),
  ],
);
