import { pgTable, integer, text, varchar, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { id, tenantId, timestamps, softDelete } from "./_common";

/** Ortak dosya yöneticisi (ek modül) */
export const sharedFolders = pgTable("shared_folders", {
  id: id(),
  tenantId: tenantId(),
  parentId: integer("parent_id"),
  name: text("name").notNull(),
  createdBy: integer("created_by"),
  ...timestamps,
  ...softDelete,
});

export const sharedFileLinks = pgTable("shared_file_links", {
  id: id(),
  tenantId: tenantId(),
  fileId: integer("file_id").notNull(),
  token: varchar("token", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdBy: integer("created_by"),
  ...timestamps,
});

/** Yardım merkezi makaleleri (tenantId null = global) */
export const helpArticles = pgTable("help_articles", {
  id: id(),
  tenantId: integer("tenant_id"),
  slug: varchar("slug", { length: 160 }).notNull(),
  category: varchar("category", { length: 64 }).notNull(),
  title: text("title").notNull(),
  bodyMd: text("body_md").notNull(),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  views: integer("views").notNull().default(0),
  isPublished: boolean("is_published").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0), // orijinal "order"
  ...timestamps,
});

/** Rapor metin alanlarında kullanılan "Hazır" metinler (kullanıcıya özel) */
export const reportSnippets = pgTable("report_snippets", {
  id: id(),
  tenantId: tenantId(),
  userId: integer("user_id").notNull(),
  text: text("text").notNull(),
  ...timestamps,
});
