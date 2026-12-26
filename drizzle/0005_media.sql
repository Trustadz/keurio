-- owner: media
CREATE SCHEMA IF NOT EXISTS "media";

CREATE TABLE "media"."asset" (
  "id" text PRIMARY KEY NOT NULL,
  "storage_key" text NOT NULL,
  "content_type" text NOT NULL,
  "byte_size" integer NOT NULL,
  "original_name" text,
  "uploaded_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "media_asset_uploaded_by_identity_principal_id_fk"
    FOREIGN KEY ("uploaded_by") REFERENCES "identity"."principal"("id")
);

CREATE UNIQUE INDEX "media_asset_storage_key_idx" ON "media"."asset" USING btree ("storage_key");
CREATE INDEX "media_asset_uploaded_by_idx" ON "media"."asset" USING btree ("uploaded_by");
