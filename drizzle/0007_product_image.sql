-- owner: products
ALTER TABLE "products"."product" ADD COLUMN "image_asset_id" text;
ALTER TABLE "products"."product" ADD CONSTRAINT "product_image_asset_id_media_asset_id_fk"
  FOREIGN KEY ("image_asset_id") REFERENCES "media"."asset"("id");
CREATE INDEX "product_image_asset_idx" ON "products"."product" USING btree ("image_asset_id");
