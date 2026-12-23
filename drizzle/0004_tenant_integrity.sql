CREATE TABLE "billing_order" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billing_order" ADD CONSTRAINT "billing_order_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "corsair_accounts_tenant_integration_uidx" ON "corsair_accounts" USING btree ("tenant_id","integration_id");--> statement-breakpoint
CREATE UNIQUE INDEX "corsair_integrations_name_uidx" ON "corsair_integrations" USING btree ("name");--> statement-breakpoint
CREATE INDEX "session_user_expiry_idx" ON "session" USING btree ("user_id","expires_at");