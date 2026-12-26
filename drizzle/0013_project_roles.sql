-- owner: identity
CREATE TABLE "identity"."project_role" (
  "role" text PRIMARY KEY NOT NULL,
  "permissions" jsonb NOT NULL,
  "updated_by" text,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "project_role_role_check"
    CHECK ("role" IN ('owner', 'contributor', 'researcher', 'price_monitor', 'purchase_manager', 'viewer')),
  CONSTRAINT "project_role_updated_by_principal_id_fk"
    FOREIGN KEY ("updated_by") REFERENCES "identity"."principal"("id") ON DELETE SET NULL
);
INSERT INTO "identity"."project_role" ("role", "permissions") VALUES
('owner', '["project.read","project.edit","project.priority","project.workflow","project.archive","project.access","product.read","product.manage","product.select","requirement.read","requirement.write","qualification.write","research.contribute","research.review","offer.read","offer.manage","offer.monitor","purchase.record","purchase.correct","wishlist.manage","activity.read","activity.comment"]'::jsonb),
('contributor', '["project.read","project.edit","project.priority","project.workflow","project.archive","product.read","product.manage","product.select","requirement.read","requirement.write","qualification.write","research.contribute","research.review","offer.read","offer.manage","wishlist.manage","activity.read","activity.comment"]'::jsonb),
('researcher', '["project.read","product.read","product.manage","requirement.read","requirement.write","qualification.write","research.contribute","research.review","activity.read","activity.comment"]'::jsonb),
('price_monitor', '["project.read","product.read","offer.read","offer.manage","offer.monitor","activity.read","activity.comment"]'::jsonb),
('purchase_manager', '["project.read","product.read","offer.read","purchase.record","purchase.correct","wishlist.manage","activity.read","activity.comment"]'::jsonb),
('viewer', '["project.read","product.read","requirement.read","offer.read","activity.read"]'::jsonb);
