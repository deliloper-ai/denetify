import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { staffOptions } from "@/lib/queries";

/* Orijinal "Hızlı İş Emri" yardımcıları: personel önerisi, İSG Katip sözleşme eşleştirmesi, departman kapsaması */

/** Kiracının personeli ve departmanları */
export async function personelDepartman(tenantId: number) {
  const kisiler = await staffOptions(tenantId);
  const ids = kisiler.map((k) => Number(k.value));
  const bag = ids.length ? await db.select().from(schema.userDepartments).where(inArray(schema.userDepartments.userId, ids)) : [];
  return kisiler.map((k) => ({ id: Number(k.value), name: k.label, depts: new Set(bag.filter((b) => b.userId === Number(k.value)).map((b) => b.departmentId)) }));
}
export async function urunDepartman(ids: number[]) {
  if (!ids.length) return new Map<number, { dept: number; deptName: string }>();
  const rows = await db.select({ id: schema.products.id, dept: schema.products.departmentId, deptName: schema.departments.name }).from(schema.products)
    .innerJoin(schema.departments, eq(schema.departments.id, schema.products.departmentId)).where(inArray(schema.products.id, ids));
  return new Map(rows.map((r) => [r.id, { dept: r.dept, deptName: r.deptName }]));
}
/** Personelin bu firmayla devam eden İSG Katip sözleşmesi */
export async function gecerliSozlesme(tenantId: number, userId: number, companyId: number) {
  const [c] = await db.select({ no: schema.isgContracts.contractNo }).from(schema.isgContracts)
    .where(and(eq(schema.isgContracts.tenantId, tenantId), eq(schema.isgContracts.userId, userId), eq(schema.isgContracts.companyId, companyId),
      eq(schema.isgContracts.status, "ongoing"), isNull(schema.isgContracts.deletedAt)));
  return c?.no ?? null;
}
export const sayiDizisi = (v: unknown) => (Array.isArray(v) ? v : [v]).map(Number).filter((n) => Number.isInteger(n) && n > 0);
