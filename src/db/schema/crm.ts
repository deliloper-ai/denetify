import {
  pgTable, integer, text, varchar, boolean, numeric, doublePrecision, index,
} from "drizzle-orm/pg-core";
import { id, tenantId, timestamps, softDelete } from "./_common";

export const sectors = pgTable("sectors", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  slug: varchar("slug", { length: 96 }).notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

/** Müşteri firma */
export const companies = pgTable("companies", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  tradeTitle: text("trade_title"),
  city: varchar("city", { length: 64 }).notNull(),
  district: varchar("district", { length: 64 }).notNull(),
  sectorId: integer("sector_id").references(() => sectors.id),
  address: text("address").notNull(),
  phone: varchar("phone", { length: 32 }),
  email: varchar("email", { length: 254 }),
  website: text("website"),
  taxOffice: text("tax_office"),
  taxNumber: varchar("tax_number", { length: 16 }),
  invoiceTitle: text("invoice_title"),
  sgkNo: varchar("sgk_no", { length: 32 }),
  referrerType: varchar("referrer_type", { length: 16 }), // company_user | staff
  referrerUserId: integer("referrer_user_id"),
  discountRate: numeric("discount_rate", { precision: 5, scale: 2 }),
  invoiceDueDays: integer("invoice_due_days"),
  hasDifferentInvoiceAddress: boolean("has_different_invoice_address").notNull().default(false),
  invoiceCity: varchar("invoice_city", { length: 64 }),
  invoiceDistrict: varchar("invoice_district", { length: 64 }),
  invoiceAddress: text("invoice_address"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
  ...softDelete,
}, (t) => [index("companies_tenant").on(t.tenantId)]);

export const companyBranches = pgTable("company_branches", {
  id: id(),
  tenantId: tenantId(),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  code: varchar("code", { length: 32 }),
  sgkNo: varchar("sgk_no", { length: 32 }),
  phone: varchar("phone", { length: 32 }),
  email: varchar("email", { length: 254 }),
  city: varchar("city", { length: 64 }),
  district: varchar("district", { length: 64 }),
  postalCode: varchar("postal_code", { length: 10 }),
  address: text("address"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
  ...softDelete,
});

/** Firma yetkilisinin birden fazla görev/ünvanı ve telefonu */
export const companyContactPhones = pgTable("company_contact_phones", {
  id: id(),
  tenantId: tenantId(),
  userId: integer("user_id").notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
});
