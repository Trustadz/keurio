-- owner: products
CREATE SCHEMA "products";
--> statement-breakpoint
CREATE TABLE "products"."product" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"name" text NOT NULL,
	"brand" text,
	"model" text,
	"variant" text,
	"description" text,
	"source_url" text,
	"image_url" text,
	"status" text DEFAULT 'candidate' NOT NULL,
	"target_price_amount_minor" bigint,
	"target_price_currency" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_status_check" CHECK ("status" IN ('candidate', 'shortlisted', 'selected', 'rejected')),
	CONSTRAINT "product_target_price_check" CHECK (("target_price_amount_minor" IS NULL) = ("target_price_currency" IS NULL)),
	CONSTRAINT "product_target_price_amount_check" CHECK ("target_price_amount_minor" IS NULL OR "target_price_amount_minor" >= 0)
);
--> statement-breakpoint
ALTER TABLE "products"."product" ADD CONSTRAINT "product_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "products"."product" ADD CONSTRAINT "product_created_by_principal_id_fk" FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "product_project_idx" ON "products"."product" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "product_status_idx" ON "products"."product" USING btree ("status");
--> statement-breakpoint
CREATE INDEX "product_created_by_idx" ON "products"."product" USING btree ("created_by");
