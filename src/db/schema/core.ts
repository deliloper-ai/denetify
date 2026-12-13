import {
  pgTable, integer, text, varchar, boolean, timestamp, date, jsonb, pgEnum,
  uniqueIndex, index, primaryKey,
} from "drizzle-orm/pg-core";
import { id, tenantId, timestamps, softDelete } from "./_common";

/* ───────────── Kiracı (muayene kuruluşu) ───────────── */

export const tenantStatus = pgEnum("tenant_status", ["active", "grace", "suspended", "cancelled"]);
export const tenantPlan = pgEnum("tenant_plan", ["starter", "business", "enterprise"]);

export const tenants = pgTable("tenants", {
  id: id(),
  slug: varchar("slug", { length: 63 }).notNull().unique(), // alt alan adı
  name: text("name").notNull(),
  plan: tenantPlan("plan").notNull().default("starter"),
  status: tenantStatus("status").notNull().default("active"),
  userLimit: integer("user_limit").notNull().default(5),
  subscriptionEndsAt: timestamp("subscription_ends_at", { withTimezone: true }),
  graceDays: integer("grace_days").notNull().default(30),
  ...timestamps,
});

/** Kiracı bazında açık/kapalı modüller (parasut, arvento, shared_files, ai_templates, offline…) */
export const tenantModules = pgTable("tenant_modules", {
  tenantId: tenantId(),
  moduleKey: varchar("module_key", { length: 64 }).notNull(),
  enabled: boolean("enabled").notNull().default(true),
  settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
}, (t) => [primaryKey({ columns: [t.tenantId, t.moduleKey] })]);

/** Anahtar/değer sistem ayarları (13 sekme) */
export const settings = pgTable("settings", {
  tenantId: tenantId(),
  key: varchar("key", { length: 128 }).notNull(),
  value: jsonb("value").notNull(),
  updatedBy: integer("updated_by"),
  ...timestamps,
}, (t) => [primaryKey({ columns: [t.tenantId, t.key] })]);

/** Belge numarası sayaçları: D.26.00001, IE.26.00001, M.26.00001 … */
export const numberSequences = pgTable("number_sequences", {
  tenantId: tenantId(),
  kind: varchar("kind", { length: 32 }).notNull(),
  year: integer("year").notNull(),
  last: integer("last").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.tenantId, t.kind, t.year] })]);

/* ───────────── Yetki ───────────── */

/** Global izin kataloğu (seed ile dolar) */
export const permissions = pgTable("permissions", {
  key: varchar("key", { length: 128 }).primaryKey(), // ör. reports.approve
  name: text("name").notNull(),
  groupKey: varchar("group_key", { length: 64 }).notNull(),
  groupName: text("group_name").notNull(),
  sort: integer("sort").notNull().default(0),
});

export const roles = pgTable("roles", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  slug: varchar("slug", { length: 64 }).notNull(),
  description: text("description"),
  scope: varchar("scope", { length: 16 }).notNull().default("staff"), // staff | company
  isActive: boolean("is_active").notNull().default(true),
  isDefault: boolean("is_default").notNull().default(false),
  isSystem: boolean("is_system").notNull().default(false),
  ...timestamps,
}, (t) => [uniqueIndex("roles_tenant_slug").on(t.tenantId, t.slug)]);

export const rolePermissions = pgTable("role_permissions", {
  roleId: integer("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  permissionKey: varchar("permission_key", { length: 128 }).notNull().references(() => permissions.key, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.roleId, t.permissionKey] })]);

export const permissionGrantType = pgEnum("permission_grant_type", ["grant", "revoke"]);

/** Kullanıcıya özel izin (rolü ezer), süreli olabilir */
export const userPermissions = pgTable("user_permissions", {
  id: id(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  permissionKey: varchar("permission_key", { length: 128 }).notNull().references(() => permissions.key, { onDelete: "cascade" }),
  type: permissionGrantType("type").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdBy: integer("created_by"),
  ...timestamps,
});

/* ───────────── Departman ───────────── */

export const departments = pgTable("departments", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  code: varchar("code", { length: 32 }),
  description: text("description"),
  managerId: integer("manager_id"),
  deputyId: integer("deputy_id"),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
  ...softDelete,
});

/* ───────────── Kullanıcı (personel + firma yetkilisi) ───────────── */

export const userKind = pgEnum("user_kind", ["staff", "company"]);

export const users = pgTable("users", {
  id: id(),
  tenantId: tenantId(),
  kind: userKind("kind").notNull().default("staff"),
  name: text("name").notNull(),
  phone: varchar("phone", { length: 32 }),
  title: text("title"), // ünvan / görev
  avatarPath: text("avatar_path"),
  roleId: integer("role_id").references(() => roles.id),
  companyId: integer("company_id"), // firma yetkilisi ise
  passwordHash: text("password_hash"),
  isActive: boolean("is_active").notNull().default(true),
  panelAccess: boolean("panel_access").notNull().default(true),
  // Personel ek bilgileri (hassas)
  nationalId: varchar("national_id", { length: 11 }), // TC
  ministryRegNo: varchar("ministry_reg_no", { length: 100 }), // EKİPNET / bakanlık kayıt no
  diplomaNo: varchar("diploma_no", { length: 100 }),
  diplomaDate: date("diploma_date"),
  hireDate: date("hire_date"),
  signaturePath: text("signature_path"), // ıslak imza görseli
  wetSignatureEnabled: boolean("wet_signature_enabled").notNull().default(false), // raporlarda kullan
  wetSignatureSettings: jsonb("wet_signature_settings").$type<Record<string, unknown>>(), // konum/boyut ayarı (orijinal settings)
  wetSignatureMeta: jsonb("wet_signature_meta").$type<{ tarih: string; kimId: number; silindi?: boolean }>(), // son değişiklik
  // Firma yetkilisi: kim getirdi
  referrerType: varchar("referrer_type", { length: 16 }),
  referrerUserId: integer("referrer_user_id"),
  // Güvenlik
  totpSecret: text("totp_secret"),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  preferences: jsonb("preferences").$type<Record<string, unknown>>().notNull().default({}), // menü sırası, tema, dashboard düzeni
  ...timestamps,
  ...softDelete,
}, (t) => [index("users_tenant_kind").on(t.tenantId, t.kind)]);

export const emailType = pgEnum("email_type", ["main", "work", "personal", "billing"]);

export const userEmails = pgTable("user_emails", {
  id: id(),
  tenantId: tenantId(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  email: varchar("email", { length: 254 }).notNull(),
  type: emailType("type").notNull().default("main"),
  isPrimary: boolean("is_primary").notNull().default(false),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
}, (t) => [uniqueIndex("user_emails_tenant_email").on(t.tenantId, t.email)]);

export const userDepartments = pgTable("user_departments", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  departmentId: integer("department_id").notNull().references(() => departments.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.departmentId] })]);

/** Firma yetkilisinin bağlı olduğu firmalar (orijinal company_ids; ana firma users.company_id) */
export const userCompanies = pgTable("user_companies", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  companyId: integer("company_id").notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.companyId] })]);

export const sessions = pgTable("sessions", {
  id: varchar("id", { length: 64 }).primaryKey(), // token hash
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tenantId: tenantId(),
  impersonatorId: integer("impersonator_id"), // "Portala giriş yap"
  twoFactorPassed: boolean("two_factor_passed").notNull().default(false),
  ip: varchar("ip", { length: 64 }),
  userAgent: text("user_agent"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ───────────── Denetim izi + bildirim ───────────── */

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  tenantId: tenantId(),
  actorUserId: integer("actor_user_id"),
  actorType: varchar("actor_type", { length: 16 }).notNull().default("user"), // user | customer | system
  actorLabel: text("actor_label"), // müşteri e-postası vb.
  entityType: varchar("entity_type", { length: 48 }).notNull(),
  entityId: integer("entity_id").notNull(),
  action: varchar("action", { length: 64 }).notNull(),
  before: jsonb("before"),
  after: jsonb("after"),
  meta: jsonb("meta").$type<Record<string, unknown>>(),
  ip: varchar("ip", { length: 64 }),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("audit_entity").on(t.tenantId, t.entityType, t.entityId)]);

/** Orijinal kullanıcı işlem geçmişi (GET /api/users/{id}/audit): ayrı tablo, orijinal eylem kodlarıyla */
export const userAuditLogs = pgTable("user_audit_logs", {
  id: id(),
  tenantId: tenantId(),
  action: varchar("action", { length: 96 }).notNull(), // ör. offer.create, user.departments.change
  actorUserId: integer("actor_user_id"),
  targetType: varchar("target_type", { length: 48 }), // User, Offer, WorkOrder, Setting …
  targetId: integer("target_id"),
  before: jsonb("before"),
  after: jsonb("after"),
  ip: varchar("ip", { length: 64 }),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("user_audit_actor").on(t.tenantId, t.actorUserId), index("user_audit_target").on(t.tenantId, t.targetType, t.targetId)]);

export const notifications = pgTable("notifications", {
  id: id(),
  tenantId: tenantId(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 64 }).notNull(), // orijinaldeki "group": report_fill, reminder, device, vehicle, offer…
  level: varchar("level", { length: 16 }).notNull().default("info"), // orijinaldeki "type": info | warning | error | success
  title: text("title").notNull(),
  body: text("body"),
  url: text("url"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("notifications_user").on(t.userId, t.readAt)]);

/** Dosyalar: firma/teklif dosyaları, fotoğraflar, PDF'ler, imzalar */
export const files = pgTable("files", {
  id: id(),
  tenantId: tenantId(),
  ownerType: varchar("owner_type", { length: 48 }), // company | offer | report | device | …
  ownerId: integer("owner_id"),
  name: text("name").notNull(),
  originalName: text("original_name"),
  storagePath: text("storage_path").notNull(),
  mime: varchar("mime", { length: 128 }),
  size: integer("size"),
  category: varchar("category", { length: 32 }), // document | image | contract | certificate | report | other
  description: text("description"),
  isPublic: boolean("is_public").notNull().default(false),
  uploadedBy: integer("uploaded_by"),
  ...timestamps,
  ...softDelete,
}, (t) => [index("files_owner").on(t.tenantId, t.ownerType, t.ownerId)]);

/** Zengin metin editöründe kaydedilen hazır metinler */
export const textSnippets = pgTable("text_snippets", {
  id: id(),
  tenantId: tenantId(),
  userId: integer("user_id"),
  title: text("title").notNull(),
  html: text("html").notNull(),
  ...timestamps,
});
