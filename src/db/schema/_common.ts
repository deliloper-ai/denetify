import { integer, timestamp } from "drizzle-orm/pg-core";

/** Her tabloda ortak: id, kiracı, zaman damgaları */
export const id = () => integer("id").primaryKey().generatedAlwaysAsIdentity();

export const tenantId = () => integer("tenant_id").notNull();

export const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const softDelete = {
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
};
