import {
  pgTable, integer, text, varchar, boolean, numeric, jsonb, timestamp, primaryKey, pgEnum,
} from "drizzle-orm/pg-core";
import { id, tenantId, timestamps, softDelete } from "./_common";
import { departments } from "./core";
import type { TemplateSchema, TemplateDesign } from "@/lib/report-template/types";

/* ───────────── Ürün & Hizmet ───────────── */

export const products = pgTable("products", {
  id: id(),
  tenantId: tenantId(),
  serviceName: text("service_name").notNull(),
  serviceCode: varchar("service_code", { length: 32 }),
  departmentId: integer("department_id").notNull().references(() => departments.id),
  controlPeriodMonths: integer("control_period_months"),
  description: text("description"),
  inspectionDurationMin: integer("inspection_duration_min").notNull().default(60),
  isAccredited: boolean("is_accredited").notNull().default(false),
  price: numeric("price", { precision: 12, scale: 2 }).notNull().default("0"),
  taxRate: numeric("tax_rate", { precision: 5, scale: 2 }).notNull().default("20"),
  hasMultiplePoints: boolean("has_multiple_points").notNull().default(false),
  extraPointPrice: numeric("extra_point_price", { precision: 12, scale: 2 }),
  extraPointDurationMin: integer("extra_point_duration_min"),
  defaultReportTemplateId: integer("default_report_template_id"),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
  ...softDelete,
});

/* ───────────── Dokümantasyon ───────────── */

export const documentationType = pgEnum("documentation_type", ["standard", "instruction", "procedure", "other"]);

export const documentations = pgTable("documentations", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  type: documentationType("type").notNull(),
  description: text("description"),
  fileId: integer("file_id"),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
  ...softDelete,
});

export const productDocumentations = pgTable("product_documentations", {
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  documentationId: integer("documentation_id").notNull().references(() => documentations.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.productId, t.documentationId] })]);

/* ───────────── Teklif taslakları ───────────── */

export const offerTemplates = pgTable("offer_templates", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  coverLetterHtml: text("cover_letter_html").notNull().default(""),
  termsHtml: text("terms_html").notNull().default(""),
  emailHtml: text("email_html").notNull().default(""),
  signatureHtml: text("signature_html").notNull().default(""),
  customerResponseHtml: text("customer_response_html").notNull().default(""),
  attachmentFileIds: jsonb("attachment_file_ids").$type<number[]>().notNull().default([]),
  design: jsonb("design").$type<Record<string, unknown>>().notNull().default({}),
  createdBy: integer("created_by"),
  ...timestamps,
  ...softDelete,
});

/* ───────────── Rapor taslakları (sürümlü) ───────────── */

export const inspectionType = pgEnum("inspection_type", ["periodic", "standard_audit", "isg_technical", "maintenance"]);

export const reportTemplates = pgTable("report_templates", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  inspectionType: inspectionType("inspection_type").notNull().default("periodic"),
  description: text("description"),
  formNo: varchar("form_no", { length: 32 }),
  controlFormNo: varchar("control_form_no", { length: 32 }),
  iconFileId: integer("icon_file_id"),
  coverFileId: integer("cover_file_id"),
  excelFileId: integer("excel_file_id"), // Excel hesaplama motoru
  isActive: boolean("is_active").notNull().default(true),
  isDefault: boolean("is_default").notNull().default(false),
  /** Düzenlenen (henüz yayınlanmamış) taslak */
  draftSchema: jsonb("draft_schema").$type<TemplateSchema>().notNull(),
  draftDesign: jsonb("draft_design").$type<TemplateDesign>().notNull(),
  currentVersionId: integer("current_version_id"),
  createdBy: integer("created_by"),
  ...timestamps,
  ...softDelete,
});

/** Yayınlanmış, değişmez sürüm — raporlar buna bağlanır */
export const reportTemplateVersions = pgTable("report_template_versions", {
  id: id(),
  tenantId: tenantId(),
  templateId: integer("template_id").notNull().references(() => reportTemplates.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  schema: jsonb("schema").$type<TemplateSchema>().notNull(),
  design: jsonb("design").$type<TemplateDesign>().notNull(),
  excelFileId: integer("excel_file_id"),
  publishedBy: integer("published_by"),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reportTemplateDevices = pgTable("report_template_devices", {
  templateId: integer("template_id").notNull().references(() => reportTemplates.id, { onDelete: "cascade" }),
  deviceId: integer("device_id").notNull(),
}, (t) => [primaryKey({ columns: [t.templateId, t.deviceId] })]);

export const reportTemplateDocumentations = pgTable("report_template_documentations", {
  templateId: integer("template_id").notNull().references(() => reportTemplates.id, { onDelete: "cascade" }),
  documentationId: integer("documentation_id").notNull(),
}, (t) => [primaryKey({ columns: [t.templateId, t.documentationId] })]);

/** Bölüm kütüphanesi: tekrar kullanılabilir bölümler */
export const sectionLibrary = pgTable("section_library", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  section: jsonb("section").notNull(),
  createdBy: integer("created_by"),
  ...timestamps,
});

/** Kaydedilmiş PDF tema/tasarımları (rapor ve teklif için) */
export const designThemes = pgTable("design_themes", {
  id: id(),
  tenantId: tenantId(),
  target: varchar("target", { length: 16 }).notNull(), // report | offer
  name: text("name").notNull(),
  design: jsonb("design").notNull(),
  ...timestamps,
});
