-- owner: purchases
CREATE SCHEMA "purchases";
--> statement-breakpoint
CREATE TABLE "purchases"."wishlist_intent" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"preference" text DEFAULT 'still_deciding' NOT NULL,
	"notes" text,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wishlist_preference_check" CHECK ("preference" IN ('exact', 'alternatives', 'still_deciding'))
);
--> statement-breakpoint
CREATE TABLE "purchases"."purchase_record" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"product_id" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"acquired_on" date NOT NULL,
	"amount_minor" bigint,
	"currency" text,
	"retailer" text,
	"note" text,
	"status" text DEFAULT 'active' NOT NULL,
	"supersedes_id" text,
	"recorded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "purchase_status_check" CHECK ("status" IN ('active', 'corrected', 'voided')),
	CONSTRAINT "purchase_quantity_check" CHECK ("quantity" > 0),
	CONSTRAINT "purchase_amount_check" CHECK (("amount_minor" IS NULL) = ("currency" IS NULL)),
	CONSTRAINT "purchase_amount_nonnegative_check" CHECK ("amount_minor" IS NULL OR "amount_minor" >= 0),
	CONSTRAINT "purchase_supersedes_not_self_check" CHECK ("supersedes_id" IS NULL OR "supersedes_id" <> "id")
);
--> statement-breakpoint
ALTER TABLE "purchases"."wishlist_intent" ADD CONSTRAINT "wishlist_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "purchases"."wishlist_intent" ADD CONSTRAINT "wishlist_created_by_principal_id_fk" FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "purchases"."wishlist_intent" ADD CONSTRAINT "wishlist_updated_by_principal_id_fk" FOREIGN KEY ("updated_by") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "purchases"."purchase_record" ADD CONSTRAINT "purchase_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "purchases"."purchase_record" ADD CONSTRAINT "purchase_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "products"."product"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "purchases"."purchase_record" ADD CONSTRAINT "purchase_supersedes_id_purchase_record_id_fk" FOREIGN KEY ("supersedes_id") REFERENCES "purchases"."purchase_record"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "purchases"."purchase_record" ADD CONSTRAINT "purchase_recorded_by_principal_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "wishlist_intent_project_idx" ON "purchases"."wishlist_intent" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "purchase_project_idx" ON "purchases"."purchase_record" USING btree ("project_id");
--> statement-breakpoint
CREATE INDEX "purchase_product_idx" ON "purchases"."purchase_record" USING btree ("product_id");
--> statement-breakpoint
CREATE INDEX "purchase_status_idx" ON "purchases"."purchase_record" USING btree ("status");
--> statement-breakpoint
CREATE UNIQUE INDEX "purchase_supersedes_idx" ON "purchases"."purchase_record" USING btree ("supersedes_id");
