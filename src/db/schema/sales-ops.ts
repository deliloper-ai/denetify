import {
  pgTable, integer, text, varchar, boolean, numeric, jsonb, timestamp, date, pgEnum, index, uniqueIndex,
} from "drizzle-orm/pg-core";
import { id, tenantId, timestamps, softDelete } from "./_common";
import { companies, companyBranches } from "./crm";
import { products, reportTemplateVersions, offerTemplates } from "./catalog";

/* ───────────── Teklif ───────────── */

export const offerStatus = pgEnum("offer_status", ["draft", "sent", "approved", "rejected", "expired"]);

export const offers = pgTable("offers", {
  id: id(),
  tenantId: tenantId(),
  no: varchar("no", { length: 32 }).notNull(), // D.26.00001
  companyId: integer("company_id").notNull().references(() => companies.id),
  branchId: integer("branch_id").references(() => companyBranches.id),
  contactUserId: integer("contact_user_id"),
  preparedBy: integer("prepared_by"),
  offerDate: date("offer_date").notNull(),
  validUntil: date("valid_until").notNull(),
  templateId: integer("template_id").references(() => offerTemplates.id),
  discountType: varchar("discount_type", { length: 8 }).notNull().default("percent"), // percent | amount
  discountValue: numeric("discount_value", { precision: 12, scale: 2 }).notNull().default("0"),
  transportCost: numeric("transport_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  showVat: boolean("show_vat").notNull().default(true),
  notes: text("notes"),
  status: offerStatus("status").notNull().default("draft"),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),   // KDV hariç (iskonto sonrası)
  vatTotal: numeric("vat_total", { precision: 14, scale: 2 }).notNull().default("0"),
  total: numeric("total", { precision: 14, scale: 2 }).notNull().default("0"),
  publicToken: varchar("public_token", { length: 64 }).notNull(),
  pdfFileId: integer("pdf_file_id"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note"),
  ...timestamps,
  ...softDelete,
}, (t) => [uniqueIndex("offers_tenant_no").on(t.tenantId, t.no), uniqueIndex("offers_token").on(t.publicToken)]);

export const offerItems = pgTable("offer_items", {
  id: id(),
  tenantId: tenantId(),
  offerId: integer("offer_id").notNull().references(() => offers.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id),
  name: text("name").notNull(),
  isAccredited: boolean("is_accredited").notNull().default(false),
  periodMonths: integer("period_months"),
  quantity: integer("quantity").notNull().default(1),
  extraPoints: integer("extra_points").notNull().default(0),
  unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
  extraPointPrice: numeric("extra_point_price", { precision: 12, scale: 2 }).notNull().default("0"),
  taxRate: numeric("tax_rate", { precision: 5, scale: 2 }).notNull().default("20"),
  lineTotal: numeric("line_total", { precision: 14, scale: 2 }).notNull(),
  sort: integer("sort").notNull().default(0),
});

/** E-posta gönderimleri (teklif / rapor) ve müşteri etkileşim takibi için ortak */
export const emailDispatches = pgTable("email_dispatches", {
  id: id(),
  tenantId: tenantId(),
  entityType: varchar("entity_type", { length: 32 }).notNull(), // offer | work_order | report
  entityId: integer("entity_id").notNull(),
  recipients: jsonb("recipients").$type<string[]>().notNull(),
  subject: text("subject"),
  sentBy: integer("sent_by"),
  trackingToken: varchar("tracking_token", { length: 64 }).notNull(),
  meta: jsonb("meta").$type<Record<string, unknown>>(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("dispatch_entity").on(t.tenantId, t.entityType, t.entityId)]);

/* ───────────── İş emri ───────────── */

export const workOrderStatus = pgEnum("work_order_status", ["not_started", "partial", "completed", "sent", "cancelled"]);

export const workOrders = pgTable("work_orders", {
  id: id(),
  tenantId: tenantId(),
  no: varchar("no", { length: 32 }).notNull(), // IE.26.00001
  companyId: integer("company_id").notNull().references(() => companies.id),
  branchId: integer("branch_id").references(() => companyBranches.id),
  contactUserId: integer("contact_user_id"),
  offerId: integer("offer_id"),
  isgContractId: integer("isg_contract_id"),
  inspectionAddress: text("inspection_address").notNull(),
  openedOn: date("opened_on").notNull(),
  startAt: timestamp("start_at", { withTimezone: true }).notNull(),
  endAt: timestamp("end_at", { withTimezone: true }).notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  status: workOrderStatus("status").notNull().default("not_started"),
  progress: integer("progress").notNull().default(0),
  notes: text("notes"),
  notifySettings: jsonb("notify_settings").$type<Record<string, unknown>>().notNull().default({}),
  cancelReason: text("cancel_reason"),
  createdBy: integer("created_by"),
  ...timestamps,
  ...softDelete,
}, (t) => [uniqueIndex("work_orders_tenant_no").on(t.tenantId, t.no)]);

export const workOrderItems = pgTable("work_order_items", {
  id: id(),
  tenantId: tenantId(),
  workOrderId: integer("work_order_id").notNull().references(() => workOrders.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id),
  name: text("name").notNull(),
  isAccredited: boolean("is_accredited").notNull().default(false),
  periodMonths: integer("period_months"),
  quantity: integer("quantity").notNull().default(1),
  extraPoints: integer("extra_points").notNull().default(0),
  unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull().default("0"),
  sort: integer("sort").notNull().default(0),
});

export const workOrderStaff = pgTable("work_order_staff", {
  id: id(),
  tenantId: tenantId(),
  workOrderId: integer("work_order_id").notNull().references(() => workOrders.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull(),
  contractNo: varchar("contract_no", { length: 32 }), // İSG-KATİP sözleşme no
});

/* ───────────── Rapor ───────────── */

export const reportStatus = pgEnum("report_status", [
  "pending",            // havuzda / başlatılmadı
  "filling",            // taslak / dolduruluyor
  "inspector_pending",  // muayeneci onayı bekliyor
  "approver_pending",   // onaylayıcı onayı bekliyor
  "completed",
  "rejected",
]);

export const reportResult = pgEnum("report_result", ["pending", "suitable", "conditional", "unsuitable"]);

export const reports = pgTable("reports", {
  id: id(),
  tenantId: tenantId(),
  no: varchar("no", { length: 40 }).notNull(), // M.26.00001 (+ RV-1)
  workOrderId: integer("work_order_id").notNull().references(() => workOrders.id),
  workOrderItemId: integer("work_order_item_id"),
  productId: integer("product_id").notNull().references(() => products.id),
  companyId: integer("company_id").notNull().references(() => companies.id),
  templateVersionId: integer("template_version_id").references(() => reportTemplateVersions.id),
  assignedUserId: integer("assigned_user_id"),
  approverUserId: integer("approver_user_id"),
  status: reportStatus("status").notNull().default("pending"),
  result: reportResult("result").notNull().default("pending"),
  equipmentSerial: text("equipment_serial"),
  equipmentLocation: text("equipment_location"),
  answers: jsonb("answers").$type<Record<string, unknown>>().notNull().default({}),
  findings: text("findings"),
  conformityDecider: varchar("conformity_decider", { length: 8 }).notNull().default("system"), // system | user
  customConformityText: text("custom_conformity_text"),
  inspectionAt: timestamp("inspection_at", { withTimezone: true }),
  /** Muayene bitiş saati (orijinal work_order_reports.end_time); Analiz > ortalama muayene süresi */
  inspectionEndAt: timestamp("inspection_end_at", { withTimezone: true }),
  reportDate: date("report_date"),
  nextInspectionDate: date("next_inspection_date"),
  revisionNo: integer("revision_no").notNull().default(0),
  parentReportId: integer("parent_report_id"),
  isExternalPdf: boolean("is_external_pdf").notNull().default(false),
  externalPdfFileId: integer("external_pdf_file_id"),
  pdfFileId: integer("pdf_file_id"),
  publicToken: varchar("public_token", { length: 64 }).notNull(),
  verifyCode: varchar("verify_code", { length: 32 }).notNull(),
  esigned: boolean("esigned").notNull().default(false),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  inspectorApprovedAt: timestamp("inspector_approved_at", { withTimezone: true }),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  approvedBy: integer("approved_by"),
  rejectReason: text("reject_reason"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  appVersion: varchar("app_version", { length: 32 }),
  ...timestamps,
  ...softDelete,
}, (t) => [
  uniqueIndex("reports_tenant_no").on(t.tenantId, t.no),
  uniqueIndex("reports_token").on(t.publicToken),
  index("reports_wo").on(t.workOrderId),
  index("reports_assigned").on(t.tenantId, t.assignedUserId, t.status),
]);

export const reportDevices = pgTable("report_devices", {
  reportId: integer("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
  deviceId: integer("device_id").notNull(),
  snapshot: jsonb("snapshot"), // rapor anındaki kalibrasyon bilgisi
});

export const reportDocumentations = pgTable("report_documentations", {
  reportId: integer("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
  documentationId: integer("documentation_id").notNull(),
});

/* ───────────── Karekod etiket stoğu ───────────── */

export const labelBatches = pgTable("label_batches", {
  id: id(),
  tenantId: tenantId(),
  name: text("name"),
  count: integer("count").notNull(),
  createdBy: integer("created_by"),
  ...timestamps,
});

export const labelStatus = pgEnum("label_status", ["empty", "assigned", "cancelled"]);

export const labels = pgTable("labels", {
  id: id(),
  tenantId: tenantId(),
  code: varchar("code", { length: 16 }).notNull(), // DZL-XXXXXX benzeri
  batchId: integer("batch_id").references(() => labelBatches.id),
  status: labelStatus("status").notNull().default("empty"),
  reportId: integer("report_id"),
  assignedBy: integer("assigned_by"),
  assignedAt: timestamp("assigned_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [uniqueIndex("labels_code").on(t.code)]);

/* ───────────── Rapor itirazı ───────────── */

export const appealStatus = pgEnum("appeal_status", ["open", "revision_pending", "resolved", "rejected", "withdrawn"]);

export const reportAppeals = pgTable("report_appeals", {
  id: id(),
  tenantId: tenantId(),
  reportId: integer("report_id").notNull().references(() => reports.id),
  companyId: integer("company_id").notNull(),
  appellantUserId: integer("appellant_user_id").notNull(),
  reason: text("reason").notNull(),
  status: appealStatus("status").notNull().default("open"),
  response: text("response"),
  handledBy: integer("handled_by"),
  handledAt: timestamp("handled_at", { withTimezone: true }),
  ...timestamps,
});
