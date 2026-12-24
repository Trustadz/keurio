-- owner: projects
CREATE SCHEMA "projects";
--> statement-breakpoint
CREATE TABLE "projects"."project" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"workflow" text DEFAULT 'inbox' NOT NULL,
	"rank" integer NOT NULL,
	"budget_amount_minor" bigint,
	"budget_currency" text,
	"blocker_note" text,
	"shopping_intent" text,
	"archived_at" timestamp with time zone,
	"workflow_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_workflow_check" CHECK ("workflow" IN ('inbox', 'backlog', 'researching', 'decided', 'ready', 'purchased')),
	CONSTRAINT "project_budget_check" CHECK (("budget_amount_minor" IS NULL) = ("budget_currency" IS NULL)),
	CONSTRAINT "project_budget_amount_check" CHECK ("budget_amount_minor" IS NULL OR "budget_amount_minor" >= 0)
);
--> statement-breakpoint
ALTER TABLE "projects"."project" ADD CONSTRAINT "project_created_by_principal_id_fk" FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "project_rank_idx" ON "projects"."project" USING btree ("rank");
--> statement-breakpoint
CREATE INDEX "project_workflow_idx" ON "projects"."project" USING btree ("workflow");
--> statement-breakpoint
CREATE INDEX "project_created_by_idx" ON "projects"."project" USING btree ("created_by");
--> statement-breakpoint
CREATE INDEX "project_archived_at_idx" ON "projects"."project" USING btree ("archived_at");
