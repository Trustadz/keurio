-- owner: research
CREATE TABLE "research"."proposal" (
  "id" text PRIMARY KEY NOT NULL,
  "project_id" text NOT NULL,
  "product_id" text,
  "kind" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "title" text NOT NULL,
  "rationale" text,
  "payload" jsonb NOT NULL,
  "source_id" text,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "reviewed_by" text,
  "reviewed_at" timestamp with time zone,
  "review_note" text,
  "accepted_entity_type" text,
  "accepted_entity_id" text,
  CONSTRAINT "research_proposal_project_id_projects_project_id_fk"
    FOREIGN KEY ("project_id") REFERENCES "projects"."project"("id"),
  CONSTRAINT "research_proposal_product_id_products_product_id_fk"
    FOREIGN KEY ("product_id") REFERENCES "products"."product"("id"),
  CONSTRAINT "research_proposal_source_id_research_source_id_fk"
    FOREIGN KEY ("source_id") REFERENCES "research"."source"("id"),
  CONSTRAINT "research_proposal_created_by_identity_principal_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id"),
  CONSTRAINT "research_proposal_reviewed_by_identity_principal_id_fk"
    FOREIGN KEY ("reviewed_by") REFERENCES "identity"."principal"("id"),
  CONSTRAINT "research_proposal_kind_check"
    CHECK ("kind" IN ('candidate', 'qualification', 'finding')),
  CONSTRAINT "research_proposal_status_check"
    CHECK ("status" IN ('pending', 'accepted', 'dismissed'))
);
CREATE INDEX "research_proposal_project_idx"
  ON "research"."proposal" USING btree ("project_id", "status");
CREATE INDEX "research_proposal_product_idx"
  ON "research"."proposal" USING btree ("product_id");
CREATE INDEX "research_proposal_created_by_idx"
  ON "research"."proposal" USING btree ("created_by");
CREATE INDEX "research_proposal_reviewed_by_idx"
  ON "research"."proposal" USING btree ("reviewed_by");
CREATE INDEX "research_proposal_source_idx"
  ON "research"."proposal" USING btree ("source_id");
