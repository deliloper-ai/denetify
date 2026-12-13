import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";

/** Açılır listeler için ortak sorgular */
export const staffOptions = (T: number) =>
  db.select({ value: schema.users.id, label: schema.users.name }).from(schema.users)
    .where(and(eq(schema.users.tenantId, T), eq(schema.users.kind, "staff"), eq(schema.users.isActive, true), isNull(schema.users.deletedAt)))
    .orderBy(asc(schema.users.name));

export const departmentOptions = (T: number) =>
  db.select({ value: schema.departments.id, label: schema.departments.name }).from(schema.departments)
    .where(and(eq(schema.departments.tenantId, T), isNull(schema.departments.deletedAt)))
    .orderBy(asc(schema.departments.name));

export const sectorOptions = (T: number) =>
  db.select({ value: schema.sectors.id, label: schema.sectors.name }).from(schema.sectors)
    .where(and(eq(schema.sectors.tenantId, T), eq(schema.sectors.isActive, true)))
    .orderBy(asc(schema.sectors.name));

export const companyOptions = (T: number) =>
  db.select({ value: schema.companies.id, label: schema.companies.name, sub: schema.companies.taxNumber }).from(schema.companies)
    .where(and(eq(schema.companies.tenantId, T), isNull(schema.companies.deletedAt)))
    .orderBy(asc(schema.companies.name));

export const roleOptions = (T: number, scope: "staff" | "company") =>
  db.select({ value: schema.roles.id, label: schema.roles.name }).from(schema.roles)
    .where(and(eq(schema.roles.tenantId, T), eq(schema.roles.scope, scope), eq(schema.roles.isActive, true)))
    .orderBy(asc(schema.roles.name));
