import {
  pgTable, integer, text, varchar, boolean, numeric, jsonb, timestamp, date, pgEnum, doublePrecision, index, uniqueIndex,
} from "drizzle-orm/pg-core";
import { id, tenantId, timestamps, softDelete } from "./_common";

/* ───────────── Ölçüm cihazları ───────────── */

export const deviceUsage = pgEnum("device_usage", ["field", "verification"]);
export const deviceStatus = pgEnum("device_status", ["active", "passive", "maintenance"]);
export const periodUnit = pgEnum("period_unit", ["day", "week", "month", "year"]);
export const assignmentType = pgEnum("assignment_type", ["public", "department", "user"]);

export const devices = pgTable("devices", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  usageType: deviceUsage("usage_type").notNull().default("field"),
  status: deviceStatus("status").notNull().default("active"),
  manufacturer: text("manufacturer"),
  model: text("model"),
  serialNumber: text("serial_number"),
  photoFileId: integer("photo_file_id"),
  assignmentType: assignmentType("assignment_type").notNull().default("public"),
  hasMaintenance: boolean("has_maintenance").notNull().default(false),
  maintenancePeriodValue: integer("maintenance_period_value"),
  maintenancePeriodUnit: periodUnit("maintenance_period_unit"),
  lastMaintenanceDate: date("last_maintenance_date"),
  nextMaintenanceDate: date("next_maintenance_date"),
  hasVerification: boolean("has_verification").notNull().default(false),
  verificationPeriodValue: integer("verification_period_value"),
  verificationPeriodUnit: periodUnit("verification_period_unit"),
  lastVerificationDate: date("last_verification_date"),
  nextVerificationDate: date("next_verification_date"),
  hasCalibration: boolean("has_calibration").notNull().default(false),
  calibrationPeriodValue: integer("calibration_period_value"),
  calibrationPeriodUnit: periodUnit("calibration_period_unit"),
  lastCalibrationDate: date("last_calibration_date"),
  nextCalibrationDate: date("next_calibration_date"),
  calibrationCertificateNo: text("calibration_certificate_no"),
  calibrationLab: text("calibration_lab"),
  verificationAcceptance: numeric("verification_acceptance", { precision: 12, scale: 4 }),
  verificationUnit: varchar("verification_unit", { length: 32 }),
  verificationPoints: text("verification_points"),
  verificationQuestions: jsonb("verification_questions").$type<{ title: string; questions: string[] }[]>().notNull().default([]),
  notes: text("notes"),
  scanToken: varchar("scan_token", { length: 64 }).notNull(),
  ...timestamps,
  ...softDelete,
});

export const deviceAssignees = pgTable("device_assignees", {
  id: id(),
  deviceId: integer("device_id").notNull().references(() => devices.id, { onDelete: "cascade" }),
  departmentId: integer("department_id"),
  userId: integer("user_id"),
});

export const deviceEventType = pgEnum("device_event_type", ["maintenance", "verification", "calibration"]);

/** İzlenebilirlik ağacı kayıtları */
export const deviceEvents = pgTable("device_events", {
  id: id(),
  tenantId: tenantId(),
  deviceId: integer("device_id").notNull().references(() => devices.id, { onDelete: "cascade" }),
  type: deviceEventType("type").notNull(),
  performedOn: date("performed_on").notNull(),
  nextDueOn: date("next_due_on"),
  result: varchar("result", { length: 16 }), // pass | fail
  certificateNo: text("certificate_no"),
  lab: text("lab"),
  measurements: jsonb("measurements"),
  notes: text("notes"),
  fileId: integer("file_id"),
  performedBy: integer("performed_by"),
  ...timestamps,
});

/* ───────────── Araçlar ───────────── */

export const vehicleType = pgEnum("vehicle_type", ["private", "commercial"]);
export const vehicleStatus = pgEnum("vehicle_status", ["active", "passive", "sold"]);

export const vehicles = pgTable("vehicles", {
  id: id(),
  tenantId: tenantId(),
  plateNumber: varchar("plate_number", { length: 16 }).notNull(),
  vehicleType: vehicleType("vehicle_type").notNull(),
  brand: text("brand"),
  model: text("model"),
  modelYear: integer("model_year"),
  status: vehicleStatus("status").notNull().default("active"),
  licenseFileId: integer("license_file_id"),
  inspectionDue: date("inspection_due"),
  emissionDue: date("emission_due"),
  insuranceDue: date("insurance_due"),
  cascoDue: date("casco_due"),
  assignedUserId: integer("assigned_user_id"),
  fuelType: varchar("fuel_type", { length: 16 }),
  consumptionPer100: numeric("consumption_per_100", { precision: 6, scale: 2 }),
  notes: text("notes"),
  scanToken: varchar("scan_token", { length: 64 }).notNull(),
  ...timestamps,
  ...softDelete,
});

export const vehicleFuelLogs = pgTable("vehicle_fuel_logs", {
  id: id(),
  tenantId: tenantId(),
  vehicleId: integer("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  filledOn: date("filled_on").notNull(),
  liters: numeric("liters", { precision: 8, scale: 2 }).notNull(),
  unitPrice: numeric("unit_price", { precision: 8, scale: 2 }).notNull(),
  total: numeric("total", { precision: 10, scale: 2 }).notNull(),
  odometer: integer("odometer"),
  userId: integer("user_id"),
  ...timestamps,
});

/** Araç kayıtları: muayene/sigorta yenileme, hasar, bakım vb. */
export const vehicleLogs = pgTable("vehicle_logs", {
  id: id(),
  tenantId: tenantId(),
  vehicleId: integer("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  kind: varchar("kind", { length: 32 }).notNull(), // inspection | emission | insurance | casco | service | damage | other
  happenedOn: date("happened_on").notNull(),
  validUntil: date("valid_until"),
  cost: numeric("cost", { precision: 10, scale: 2 }),
  notes: text("notes"),
  fileId: integer("file_id"),
  userId: integer("user_id"),
  ...timestamps,
});

/* ───────────── İSG-KATİP sözleşmeleri ───────────── */

export const isgContractStatus = pgEnum("isg_contract_status", [
  "ongoing", "needs_update", "pending_approval", "duration_update_pending",
  "over_minimum", "past", "terminated", "cancelled",
]);

export const isgContracts = pgTable("isg_contracts", {
  id: id(),
  tenantId: tenantId(),
  contractNo: varchar("contract_no", { length: 32 }).notNull(),
  status: isgContractStatus("status").notNull().default("ongoing"),
  companyTitle: text("company_title").notNull(),
  sgkNo: varchar("sgk_no", { length: 32 }),
  city: varchar("city", { length: 64 }),
  workerCount: integer("worker_count"),
  dangerClass: varchar("danger_class", { length: 32 }),
  naceCode: varchar("nace_code", { length: 16 }),
  personnelName: text("personnel_name"),
  personnelNationalId: varchar("personnel_national_id", { length: 11 }),
  startDate: date("start_date"),
  endDate: date("end_date"),
  companyApproved: boolean("company_approved").notNull().default(false),
  personnelApproved: boolean("personnel_approved").notNull().default(false),
  equipment: jsonb("equipment").$type<Record<string, number>>().notNull().default({}),
  notes: text("notes"),
  companyId: integer("company_id"), // eşleşen firma
  userId: integer("user_id"),       // eşleşen personel
  ...timestamps,
  ...softDelete,
}, (t) => [index("isg_tenant_no").on(t.tenantId, t.contractNo)]);

/** Ekipman türü ↔ departman eşleştirmesi (orijinal isg_equipment_matches: ekipman başına bir satır, departman listesi).
 *  Sözleşmelerdeki yeni ekipman türleri ayarlar sayfası açılırken otomatik eklenir. */
export const isgEquipmentMatches = pgTable("isg_equipment_matches", {
  id: id(),
  tenantId: tenantId(),
  equipmentName: text("equipment_name").notNull(),
  departmentIds: jsonb("department_ids").$type<number[]>().notNull().default([]),
  ...timestamps,
}, (t) => [uniqueIndex("isg_equipment_matches_name").on(t.tenantId, t.equipmentName)]);

/* ───────────── İzinler & tatiller ───────────── */

export const leaveTypes = pgTable("leave_types", {
  id: id(),
  tenantId: tenantId(),
  slug: varchar("slug", { length: 64 }),
  name: text("name").notNull(),
  color: varchar("color", { length: 16 }),
  icon: varchar("icon", { length: 64 }),
  description: text("description"),
  isPaid: boolean("is_paid").notNull().default(true),
  requiresDocument: boolean("requires_document").notNull().default(false),
  maxPerYear: integer("max_per_year"),
  maxPerRequest: integer("max_per_request"),
  deductsAnnual: boolean("deducts_annual").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const leaveStatus = pgEnum("leave_status", ["pending", "approved", "rejected", "cancelled"]);
export const halfDay = pgEnum("half_day", ["full", "am", "pm"]);

export const leaveRequests = pgTable("leave_requests", {
  id: id(),
  tenantId: tenantId(),
  userId: integer("user_id").notNull(),
  leaveTypeId: integer("leave_type_id").notNull().references(() => leaveTypes.id),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  startPart: halfDay("start_part").notNull().default("full"),
  endPart: halfDay("end_part").notNull().default("full"),
  days: numeric("days", { precision: 5, scale: 1 }).notNull(),
  reason: text("reason"),
  fileId: integer("file_id"),
  status: leaveStatus("status").notNull().default("pending"),
  decidedBy: integer("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  rejectReason: text("reject_reason"),
  createdBy: integer("created_by"),
  ...timestamps,
});

export const leaveBalanceAdjustments = pgTable("leave_balance_adjustments", {
  id: id(),
  tenantId: tenantId(),
  userId: integer("user_id").notNull(),
  leaveTypeId: integer("leave_type_id"),
  days: numeric("days", { precision: 5, scale: 1 }).notNull(),
  reason: text("reason"),
  createdBy: integer("created_by"),
  ...timestamps,
});

export const holidays = pgTable("holidays", {
  id: id(),
  tenantId: tenantId(),
  date: date("date").notNull(),
  name: text("name"),
  halfDay: boolean("half_day").notNull().default(false),
  kind: varchar("kind", { length: 16 }).notNull().default("religious"), // official | religious | custom
});

/* ───────────── Takvim ───────────── */

export const calendarEvents = pgTable("calendar_events", {
  id: id(),
  tenantId: tenantId(),
  title: text("title").notNull(),
  allDay: boolean("all_day").notNull().default(false),
  startAt: timestamp("start_at", { withTimezone: true }).notNull(),
  endAt: timestamp("end_at", { withTimezone: true }),
  visibility: varchar("visibility", { length: 8 }).notNull().default("me"), // me | all
  color: varchar("color", { length: 16 }).notNull().default("blue"),
  reminderMinutes: integer("reminder_minutes"),
  reminderChannels: jsonb("reminder_channels").$type<string[]>().notNull().default(["app"]),
  recurrence: varchar("recurrence", { length: 8 }), // daily | weekly | monthly | yearly
  recurrenceInterval: integer("recurrence_interval").notNull().default(1),
  recurrenceUntil: date("recurrence_until"),
  note: text("note"),
  createdBy: integer("created_by").notNull(),
  ...timestamps,
});

export const calendarEventParticipants = pgTable("calendar_event_participants", {
  eventId: integer("event_id").notNull().references(() => calendarEvents.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull(),
});

/** Takvim gün boyama (fırça) */
export const calendarDayTags = pgTable("calendar_day_tags", {
  id: id(),
  tenantId: tenantId(),
  userId: integer("user_id"), // null = ekip
  date: date("date").notNull(),
  tag: varchar("tag", { length: 32 }).notNull(), // urgent | waiting | done | customer_approval | to_check | planned
});

/** Takvim durum rengi (orijinal PUT /api/takvim/renk): iş emri, etkinlik, rapor, teklif kayıtlarına etiket */
export const calendarColorTags = pgTable("calendar_color_tags", {
  id: id(),
  tenantId: tenantId(),
  entity: varchar("entity", { length: 24 }).notNull(), // work_order | event | report | offer | offer_renewal
  entityId: integer("entity_id").notNull(),
  tagKey: varchar("tag_key", { length: 40 }).notNull(),
  changedBy: integer("changed_by"),
  changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("calendar_color_tags_entity").on(t.tenantId, t.entity, t.entityId)]);

/** Telefon takvimi iCal abonelik bağlantısı */
export const calendarFeeds = pgTable("calendar_feeds", {
  id: id(),
  tenantId: tenantId(),
  userId: integer("user_id").notNull(),
  token: varchar("token", { length: 64 }).notNull().unique(),
  ...timestamps,
});

/* ───────────── Yol planlayıcı ───────────── */

/** Orijinal plan durağı (POST /api/route-planner/plans stops[]) */
export type RotaDurak = { id: number; company_id: number | null; branch_id: number | null; label: string; address: string | null; city: string | null; district: string | null; latitude: number; longitude: number; work_orders: { id: number; number: string }[]; distance_km: number | null };

export const routePlans = pgTable("route_plans", {
  id: id(),
  tenantId: tenantId(),
  userId: integer("user_id").notNull(),
  name: text("name"), // orijinal: title (boş olabilir)
  planDate: date("plan_date"),
  notes: text("notes"),
  startLat: doublePrecision("start_lat"),
  startLng: doublePrecision("start_lng"),
  startLabel: text("start_label"),
  algorithm: varchar("algorithm", { length: 24 }).notNull().default("nearest_neighbor"),
  vehicleId: integer("vehicle_id"),
  stops: jsonb("stops").$type<RotaDurak[]>().notNull(),
  distanceKm: numeric("distance_km", { precision: 8, scale: 2 }),
  durationMin: integer("duration_min"),
  durationSec: integer("duration_sec"),
  shareToken: varchar("share_token", { length: 64 }),
  ...timestamps,
});
