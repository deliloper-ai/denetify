CREATE TABLE "user_audit_logs" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_audit_logs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"tenant_id" integer NOT NULL,
	"action" varchar(96) NOT NULL,
	"actor_user_id" integer,
	"target_type" varchar(48),
	"target_id" integer,
	"before" jsonb,
	"after" jsonb,
	"ip" varchar(64),
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "user_audit_actor" ON "user_audit_logs" USING btree ("tenant_id","actor_user_id");--> statement-breakpoint
CREATE INDEX "user_audit_target" ON "user_audit_logs" USING btree ("tenant_id","target_type","target_id");