CREATE TABLE "calendar_color_tags" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "calendar_color_tags_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"tenant_id" integer NOT NULL,
	"entity" varchar(24) NOT NULL,
	"entity_id" integer NOT NULL,
	"tag_key" varchar(40) NOT NULL,
	"changed_by" integer,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "calendar_color_tags_entity" ON "calendar_color_tags" USING btree ("tenant_id","entity","entity_id");