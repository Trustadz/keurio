-- owner: identity
CREATE TABLE "identity"."agent_token" (
  "id" text PRIMARY KEY NOT NULL,
  "principal_id" text NOT NULL,
  "name" text NOT NULL,
  "token_hash" text NOT NULL,
  "scopes" jsonb NOT NULL,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "revoked_at" timestamp with time zone,
  "last_used_at" timestamp with time zone,
  CONSTRAINT "agent_token_principal_id_principal_id_fk"
    FOREIGN KEY ("principal_id") REFERENCES "identity"."principal"("id") ON DELETE RESTRICT,
  CONSTRAINT "agent_token_created_by_principal_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id") ON DELETE RESTRICT
);
CREATE UNIQUE INDEX "agent_token_hash_idx" ON "identity"."agent_token" USING btree ("token_hash");
CREATE INDEX "agent_token_principal_idx" ON "identity"."agent_token" USING btree ("principal_id");
CREATE INDEX "agent_token_created_by_idx" ON "identity"."agent_token" USING btree ("created_by");
