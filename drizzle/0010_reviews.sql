-- owner: research
CREATE TABLE "research"."review" (
  "id" text PRIMARY KEY NOT NULL,
  "project_id" text NOT NULL,
  "product_id" text,
  "source_id" text NOT NULL,
  "title" text NOT NULL,
  "summary" text,
  "observations" text,
  "limitations" text,
  "archived_at" timestamp with time zone,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "research_review_project_id_projects_project_id_fk"
    FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id"),
  CONSTRAINT "research_review_product_id_products_product_id_fk"
    FOREIGN KEY ("product_id") REFERENCES "products"."product"("id"),
  CONSTRAINT "research_review_source_id_research_source_id_fk"
    FOREIGN KEY ("source_id") REFERENCES "research"."source"("id"),
  CONSTRAINT "research_review_created_by_identity_principal_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id")
);
CREATE INDEX "research_review_project_idx" ON "research"."review" USING btree ("project_id");
CREATE INDEX "research_review_product_idx" ON "research"."review" USING btree ("product_id");
CREATE INDEX "research_review_source_idx" ON "research"."review" USING btree ("source_id");
CREATE INDEX "research_review_created_by_idx" ON "research"."review" USING btree ("created_by");
