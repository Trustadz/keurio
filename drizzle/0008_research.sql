-- owner: research
CREATE SCHEMA IF NOT EXISTS "research";

CREATE TABLE "research"."requirement" (
  "id" text PRIMARY KEY NOT NULL,
  "project_id" text NOT NULL,
  "text" text NOT NULL,
  "expected_value" text,
  "moscow" text NOT NULL,
  "position" integer NOT NULL,
  "revision" integer DEFAULT 1 NOT NULL,
  "archived_at" timestamp with time zone,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "research_requirement_project_id_projects_project_id_fk"
    FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id"),
  CONSTRAINT "research_requirement_created_by_identity_principal_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id"),
  CONSTRAINT "research_requirement_moscow_check"
    CHECK ("moscow" IN ('must', 'should', 'could', 'wont'))
);

CREATE INDEX "research_requirement_project_idx"
  ON "research"."requirement" USING btree ("project_id", "position");
CREATE INDEX "research_requirement_created_by_idx"
  ON "research"."requirement" USING btree ("created_by");

CREATE TABLE "research"."qualification" (
  "id" text PRIMARY KEY NOT NULL,
  "project_id" text NOT NULL,
  "requirement_id" text NOT NULL,
  "product_id" text NOT NULL,
  "status" text NOT NULL,
  "note" text,
  "requirement_revision" integer NOT NULL,
  "assessed_by" text NOT NULL,
  "assessed_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "research_qualification_project_id_projects_project_id_fk"
    FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id"),
  CONSTRAINT "research_qualification_requirement_id_research_requirement_id_fk"
    FOREIGN KEY ("requirement_id") REFERENCES "research"."requirement"("id"),
  CONSTRAINT "research_qualification_product_id_products_product_id_fk"
    FOREIGN KEY ("product_id") REFERENCES "products"."product"("id"),
  CONSTRAINT "research_qualification_assessed_by_identity_principal_id_fk"
    FOREIGN KEY ("assessed_by") REFERENCES "identity"."principal"("id"),
  CONSTRAINT "research_qualification_status_check"
    CHECK ("status" IN ('met', 'partial', 'not_met', 'unknown'))
);

CREATE UNIQUE INDEX "research_qualification_requirement_product_idx"
  ON "research"."qualification" USING btree ("requirement_id", "product_id");
CREATE INDEX "research_qualification_project_idx"
  ON "research"."qualification" USING btree ("project_id");
CREATE INDEX "research_qualification_product_idx"
  ON "research"."qualification" USING btree ("product_id");
CREATE INDEX "research_qualification_assessed_by_idx"
  ON "research"."qualification" USING btree ("assessed_by");
