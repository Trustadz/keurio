-- owner: identity
CREATE SCHEMA "identity";
--> statement-breakpoint
CREATE TABLE "identity"."principal" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "principal_kind_check" CHECK ("kind" IN ('human', 'agent', 'system'))
);
--> statement-breakpoint
INSERT INTO "identity"."principal" ("id", "kind", "display_name")
VALUES ('system', 'system', 'Keurio system');
--> statement-breakpoint
CREATE TABLE "identity"."user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	"disabled_at" timestamp,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_role_check" CHECK ("role" IN ('user', 'admin'))
);
--> statement-breakpoint
CREATE TABLE "identity"."session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "identity"."account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "identity"."verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "identity"."passkey" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"public_key" text NOT NULL,
	"user_id" text NOT NULL,
	"credential_id" text NOT NULL,
	"counter" integer NOT NULL,
	"device_type" text NOT NULL,
	"backed_up" boolean NOT NULL,
	"transports" text,
	"created_at" timestamp,
	"aaguid" text
);
--> statement-breakpoint
CREATE TABLE "identity"."enrollment_token" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"purpose" text NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "enrollment_token_purpose_check" CHECK ("purpose" IN ('bootstrap', 'invite', 'recovery'))
);
--> statement-breakpoint
CREATE TABLE "identity"."project_grant" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"principal_id" text NOT NULL,
	"role" text NOT NULL,
	"granted_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_grant_role_check" CHECK ("role" IN ('owner', 'contributor', 'researcher', 'price_monitor', 'purchase_manager', 'viewer'))
);
--> statement-breakpoint
ALTER TABLE "identity"."session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "identity"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "identity"."account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "identity"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "identity"."passkey" ADD CONSTRAINT "passkey_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "identity"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "identity"."enrollment_token" ADD CONSTRAINT "enrollment_token_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "identity"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "identity"."enrollment_token" ADD CONSTRAINT "enrollment_token_created_by_principal_id_fk" FOREIGN KEY ("created_by") REFERENCES "identity"."principal"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "identity"."project_grant" ADD CONSTRAINT "project_grant_principal_id_principal_id_fk" FOREIGN KEY ("principal_id") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "identity"."project_grant" ADD CONSTRAINT "project_grant_granted_by_principal_id_fk" FOREIGN KEY ("granted_by") REFERENCES "identity"."principal"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "identity"."session" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "identity"."account" USING btree ("user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "account_provider_account_idx" ON "identity"."account" USING btree ("provider_id","account_id");
--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "identity"."verification" USING btree ("identifier");
--> statement-breakpoint
CREATE INDEX "passkey_userId_idx" ON "identity"."passkey" USING btree ("user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "passkey_credentialID_idx" ON "identity"."passkey" USING btree ("credential_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "enrollment_token_hash_idx" ON "identity"."enrollment_token" USING btree ("token_hash");
--> statement-breakpoint
CREATE INDEX "enrollment_token_user_idx" ON "identity"."enrollment_token" USING btree ("user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "project_grant_project_principal_idx" ON "identity"."project_grant" USING btree ("project_id","principal_id");
--> statement-breakpoint
CREATE INDEX "project_grant_principal_idx" ON "identity"."project_grant" USING btree ("principal_id");
