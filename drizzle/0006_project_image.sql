-- owner: projects
ALTER TABLE "projects"."project" ADD COLUMN "image_asset_id" text;
ALTER TABLE "projects"."project" ADD CONSTRAINT "project_image_asset_id_media_asset_id_fk"
  FOREIGN KEY ("image_asset_id") REFERENCES "media"."asset"("id");
CREATE INDEX "project_image_asset_idx" ON "projects"."project" USING btree ("image_asset_id");
