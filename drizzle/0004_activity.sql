-- owner: activity
CREATE SCHEMA "activity";
--> statement-breakpoint
CREATE TABLE "activity"."audit_event" (
	"id" text PRIMARY KEY NOT NULL,
	"event_type" text NOT NULL,
	"scope_type" text NOT NULL,
	"project_id" text,
	"product_id" text,
	"target_type" text,
	"target_id" text,
	"actor_id" text NOT NULL,
	"actor_kind" text NOT NULL,
	"actor_name" text NOT NULL,
	"initiator_id" text,
	"initiator_kind" text,
	"initiator_name" text,
	"previous_values" jsonb,
	"new_values" jsonb,
	"reason" text,
	"run_id" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_scope_check" CHECK ("scope_type" IN ('project', 'product', 'user', 'system')),
	CONSTRAINT "audit_actor_kind_check" CHECK ("actor_kind" IN ('human', 'agent', 'system')),
	CONSTRAINT "audit_initiator_kind_check" CHECK ("initiator_kind" IS NULL OR "initiator_kind" IN ('human', 'agent', 'system'))
);
--> statement-breakpoint
CREATE TABLE "activity"."comment" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"product_id" text,
	"author_id" text NOT NULL,
	"author_kind" text NOT NULL,
	"author_name" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_at" timestamp with time zone,
	CONSTRAINT "comment_author_kind_check" CHECK ("author_kind" IN ('human', 'agent', 'system'))
);
--> statement-breakpoint
CREATE TABLE "activity"."comment_revision" (
	"id" text PRIMARY KEY NOT NULL,
	"comment_id" text NOT NULL,
	"body" text NOT NULL,
	"edited_by" text NOT NULL,
	"edited_by_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity"."audit_event" ADD CONSTRAINT "audit_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "activity"."audit_event" ADD CONSTRAINT "audit_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "products"."product"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "activity"."audit_event" ADD CONSTRAINT "audit_actor_id_principal_id_fk" FOREIGN KEY ("actor_id") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "activity"."audit_event" ADD CONSTRAINT "audit_initiator_id_principal_id_fk" FOREIGN KEY ("initiator_id") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "activity"."comment" ADD CONSTRAINT "comment_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "activity"."comment" ADD CONSTRAINT "comment_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "products"."product"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "activity"."comment" ADD CONSTRAINT "comment_author_id_principal_id_fk" FOREIGN KEY ("author_id") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "activity"."comment_revision" ADD CONSTRAINT "comment_revision_comment_id_comment_id_fk" FOREIGN KEY ("comment_id") REFERENCES "activity"."comment"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "activity"."comment_revision" ADD CONSTRAINT "comment_revision_edited_by_principal_id_fk" FOREIGN KEY ("edited_by") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "audit_project_time_idx" ON "activity"."audit_event" USING btree ("project_id","occurred_at");
--> statement-breakpoint
CREATE INDEX "audit_product_time_idx" ON "activity"."audit_event" USING btree ("product_id","occurred_at");
--> statement-breakpoint
CREATE INDEX "audit_actor_idx" ON "activity"."audit_event" USING btree ("actor_id");
--> statement-breakpoint
CREATE INDEX "audit_target_idx" ON "activity"."audit_event" USING btree ("target_type","target_id");
--> statement-breakpoint
CREATE INDEX "comment_project_time_idx" ON "activity"."comment" USING btree ("project_id","created_at");
--> statement-breakpoint
CREATE INDEX "comment_product_time_idx" ON "activity"."comment" USING btree ("product_id","created_at");
--> statement-breakpoint
CREATE INDEX "comment_author_idx" ON "activity"."comment" USING btree ("author_id");
--> statement-breakpoint
CREATE INDEX "comment_revision_comment_idx" ON "activity"."comment_revision" USING btree ("comment_id","created_at");
