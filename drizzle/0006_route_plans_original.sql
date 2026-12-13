ALTER TABLE "route_plans" ALTER COLUMN "name" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "route_plans" ALTER COLUMN "algorithm" SET DATA TYPE varchar(24);--> statement-breakpoint
ALTER TABLE "route_plans" ALTER COLUMN "algorithm" SET DEFAULT 'nearest_neighbor';--> statement-breakpoint
ALTER TABLE "route_plans" ADD COLUMN "plan_date" date;--> statement-breakpoint
ALTER TABLE "route_plans" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "route_plans" ADD COLUMN "start_label" text;--> statement-breakpoint
ALTER TABLE "route_plans" ADD COLUMN "duration_sec" integer;