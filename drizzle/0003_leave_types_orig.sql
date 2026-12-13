ALTER TABLE "users" ALTER COLUMN "ministry_reg_no" SET DATA TYPE varchar(100);--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "diploma_no" SET DATA TYPE varchar(100);--> statement-breakpoint
ALTER TABLE "leave_types" ALTER COLUMN "icon" SET DATA TYPE varchar(64);--> statement-breakpoint
ALTER TABLE "leave_balance_adjustments" ADD COLUMN "leave_type_id" integer;--> statement-breakpoint
ALTER TABLE "leave_types" ADD COLUMN "slug" varchar(64);--> statement-breakpoint
ALTER TABLE "leave_types" ADD COLUMN "color" varchar(16);--> statement-breakpoint
ALTER TABLE "leave_types" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "leave_types" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;