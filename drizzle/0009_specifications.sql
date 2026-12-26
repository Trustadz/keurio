-- owner: research
CREATE TABLE "research"."source" (
  "id" text PRIMARY KEY NOT NULL,
  "project_id" text NOT NULL,
  "product_id" text,
  "url" text NOT NULL,
  "title" text,
  "publisher" text,
  "retrieved_at" timestamp with time zone,
  "note" text,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "research_source_project_id_projects_project_id_fk"
    FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id"),
  CONSTRAINT "research_source_product_id_products_product_id_fk"
    FOREIGN KEY ("product_id") REFERENCES "products"."product"("id"),
  CONSTRAINT "research_source_created_by_identity_principal_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id")
);
CREATE INDEX "research_source_project_idx" ON "research"."source" USING btree ("project_id");
CREATE INDEX "research_source_product_idx" ON "research"."source" USING btree ("product_id");
CREATE INDEX "research_source_created_by_idx" ON "research"."source" USING btree ("created_by");

CREATE TABLE "research"."spec_equivalence" (
  "id" text PRIMARY KEY NOT NULL,
  "project_id" text NOT NULL,
  "label" text NOT NULL,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "research_spec_equivalence_project_id_projects_project_id_fk"
    FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id"),
  CONSTRAINT "research_spec_equivalence_created_by_identity_principal_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id")
);
CREATE INDEX "research_spec_equivalence_project_idx"
  ON "research"."spec_equivalence" USING btree ("project_id");

CREATE TABLE "research"."spec_field" (
  "id" text PRIMARY KEY NOT NULL,
  "project_id" text NOT NULL,
  "label" text NOT NULL,
  "equivalence_id" text,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "research_spec_field_project_id_projects_project_id_fk"
    FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id"),
  CONSTRAINT "research_spec_field_equivalence_id_research_spec_equivalence_id_fk"
    FOREIGN KEY ("equivalence_id") REFERENCES "research"."spec_equivalence"("id") ON DELETE SET NULL,
  CONSTRAINT "research_spec_field_created_by_identity_principal_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id")
);
CREATE UNIQUE INDEX "research_spec_field_project_label_idx"
  ON "research"."spec_field" USING btree ("project_id", "label");
CREATE INDEX "research_spec_field_project_idx"
  ON "research"."spec_field" USING btree ("project_id");
CREATE INDEX "research_spec_field_equivalence_idx"
  ON "research"."spec_field" USING btree ("equivalence_id");
CREATE INDEX "research_spec_field_created_by_idx"
  ON "research"."spec_field" USING btree ("created_by");

CREATE TABLE "research"."specification" (
  "id" text PRIMARY KEY NOT NULL,
  "project_id" text NOT NULL,
  "product_id" text NOT NULL,
  "field_id" text NOT NULL,
  "value" text NOT NULL,
  "unit" text,
  "note" text,
  "source_id" text,
  "archived_at" timestamp with time zone,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "research_specification_project_id_projects_project_id_fk"
    FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id"),
  CONSTRAINT "research_specification_product_id_products_product_id_fk"
    FOREIGN KEY ("product_id") REFERENCES "products"."product"("id"),
  CONSTRAINT "research_specification_field_id_research_spec_field_id_fk"
    FOREIGN KEY ("field_id") REFERENCES "research"."spec_field"("id"),
  CONSTRAINT "research_specification_source_id_research_source_id_fk"
    FOREIGN KEY ("source_id") REFERENCES "research"."source"("id"),
  CONSTRAINT "research_specification_created_by_identity_principal_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id")
);
CREATE INDEX "research_specification_project_idx"
  ON "research"."specification" USING btree ("project_id");
CREATE INDEX "research_specification_product_idx"
  ON "research"."specification" USING btree ("product_id");
CREATE INDEX "research_specification_field_idx"
  ON "research"."specification" USING btree ("field_id");
CREATE INDEX "research_specification_source_idx"
  ON "research"."specification" USING btree ("source_id");
CREATE INDEX "research_specification_created_by_idx"
  ON "research"."specification" USING btree ("created_by");
