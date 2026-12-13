import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";

export type IsgKisayol = {
  id: number; contractNo: string; companyTitle: string; sgkNo: string | null; personnelName: string | null; personnelTc: string | null;
  start: string | null; end: string | null; equipment: string[];
  personnel: { id: number; name: string } | null;
  company: { id: number; name: string; branchId: number | null } | null;
  /** Ekipman↔departman eşleşmesinden gelen ürünler; boşsa tüm aktif ürünler listelenir (orijinal "Departman eşleşmedi" uyarısı) */
  productIds: number[];
};

const tr = (d: string | null) => (d ? d.split("-").reverse().join(".") : null);

/** Orijinal iş emri oluşturma ?isg_contract_id=<sözleşme no> kısayolu (window.__DZP.k2):
 *  personel TC ile, firma SGK sicil no ile (önce firma, sonra şube) eşleştirilir; ürünler ekipman eşleşmesindeki departmanlardan gelir. */
export async function isgPreset(T: number, sozlesmeNo: string): Promise<IsgKisayol | null> {
  const k = schema.isgContracts;
  const [c] = await db.select().from(k).where(and(eq(k.tenantId, T), eq(k.contractNo, sozlesmeNo), isNull(k.deletedAt))).limit(1);
  if (!c) return null;
  const u = schema.users;
  const [p] = c.personnelNationalId
    ? await db.select({ id: u.id, name: u.name }).from(u).where(and(eq(u.tenantId, T), eq(u.nationalId, c.personnelNationalId))).limit(1)
    : [];
  let company: IsgKisayol["company"] = null;
  if (c.sgkNo) {
    const f = schema.companies, b = schema.companyBranches;
    const [x] = await db.select({ id: f.id, name: f.name }).from(f).where(and(eq(f.tenantId, T), eq(f.sgkNo, c.sgkNo))).limit(1);
    if (x) company = { ...x, branchId: null };
    else {
      const [y] = await db.select({ id: f.id, name: f.name, branchId: b.id }).from(b).innerJoin(f, eq(f.id, b.companyId)).where(and(eq(f.tenantId, T), eq(b.sgkNo, c.sgkNo))).limit(1);
      if (y) company = y;
    }
  }
  const equipment = Object.keys(c.equipment ?? {});
  let productIds: number[] = [];
  if (equipment.length) {
    const m = schema.isgEquipmentMatches;
    const es = await db.select({ d: m.departmentIds }).from(m).where(and(eq(m.tenantId, T), inArray(m.equipmentName, equipment)));
    const deps = [...new Set(es.flatMap((x) => x.d))];
    if (deps.length) {
      const pr = schema.products;
      productIds = (await db.select({ id: pr.id }).from(pr).where(and(eq(pr.tenantId, T), eq(pr.isActive, true), inArray(pr.departmentId, deps))).orderBy(asc(pr.id))).map((x) => x.id);
    }
  }
  return {
    id: c.id, contractNo: c.contractNo, companyTitle: c.companyTitle, sgkNo: c.sgkNo, personnelName: c.personnelName, personnelTc: c.personnelNationalId,
    start: tr(c.startDate), end: tr(c.endDate), equipment, personnel: p ?? null, company, productIds,
  };
}
