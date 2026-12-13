ALTER TABLE "users" ADD COLUMN "wet_signature_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "wet_signature_settings" jsonb;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "wet_signature_meta" jsonb;