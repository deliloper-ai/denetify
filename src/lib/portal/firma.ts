import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CurrentUser } from "@/lib/auth/session";
import { firmaIdleri } from "./veri";

type U = NonNullable<CurrentUser>;
const C = schema.companies;

/** Yetkilinin ana firması (yoksa bağlı ilk firma) */
export async function anaFirma(u: U) {
  const ids = await firmaIdleri(u);
  const rows = await db.select().from(C).where(and(eq(C.tenantId, u.tenantId), inArray(C.id, ids), isNull(C.deletedAt))).orderBy(asc(C.id));
  return { tumu: rows, ana: rows.find((c) => c.id === u.companyId) ?? rows[0] ?? null };
}
export async function firmaAdi(u: U) {
  return (await anaFirma(u)).ana?.name ?? "";
}
export async function subeler(u: U, companyId: number) {
  return db.select().from(schema.companyBranches)
    .where(and(eq(schema.companyBranches.tenantId, u.tenantId), eq(schema.companyBranches.companyId, companyId), isNull(schema.companyBranches.deletedAt)))
    .orderBy(asc(schema.companyBranches.name));
}
export async function sektorAdi(id: number | null) {
  if (!id) return null;
  const [s] = await db.select({ n: schema.sectors.name }).from(schema.sectors).where(eq(schema.sectors.id, id));
  return s?.n ?? null;
}
