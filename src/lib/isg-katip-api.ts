/* Orijinal /api/isg-katip (DataTables biçimi), /api/isg-katip/status-counts ve DELETE /api/isg-katip/{id} karşılıkları. */
import { and, count, desc, eq, gte, ilike, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import type { IsgStatus } from "@/lib/isg";

const c = schema.isgContracts;

/** Bizim durum anahtarlarımız ↔ orijinalin Türkçe durum anahtarları */
export const DURUM_ORJ: Record<IsgStatus, string> = {
  ongoing: "devam_eden", pending_approval: "onay_bekleyen", needs_update: "guncellenmesi_gereken", duration_update_pending: "sure_guncellemesi_onay_bekleyen",
  over_minimum: "asgari_sureden_fazla", terminated: "sonlandirilmis", past: "gecmis", cancelled: "iptal_edilen",
};
const ORJ_DURUM = Object.fromEntries(Object.entries(DURUM_ORJ).map(([k, v]) => [v, k])) as Record<string, IsgStatus>;

const tabani = (tenantId: number) => and(eq(c.tenantId, tenantId), isNull(c.deletedAt));
/** Orijinal tarih alanları Europe/Istanbul gece yarısı olarak UTC'ye çevrilip yazılıyor: 2026-12-05 → 2026-12-04T21:00:00.000000Z */
const gun = (d: string | null) => (d ? new Date(Date.parse(`${d}T00:00:00+03:00`)).toISOString().replace(/\.(\d{3})Z$/, ".$1000Z") : null);
const lt = (d: Date) => d.toISOString().replace(/\.(\d{3})Z$/, ".$1000Z");
const benzer = (v: string) => `%${v.replace(/[\\%_]/g, (x) => "\\" + x)}%`;

/** Orijinal IsgContract modelinin JSON'u (liste satırı ve detay sayfasına gömülen `contract`). */
export function sozlesmeJson(r: typeof c.$inferSelect) {
  const kucuk = (x: string | null) => (x == null ? null : x.toLocaleLowerCase("tr"));
  return {
    id: r.id, contract_id: r.contractNo, company_title: r.companyTitle, company_sgk_number: r.sgkNo, city: r.city, worker_count: r.workerCount,
    danger_class: r.dangerClass, nace_code: r.naceCode, personnel_tc: r.personnelNationalId, personnel_name: r.personnelName,
    start_date: gun(r.startDate), end_date: gun(r.endDate),
    equipments: Object.entries(r.equipment ?? {}).map(([name, n]) => ({ name, count: n, usedCount: 0 })),
    company_approved: r.companyApproved, personnel_approved: r.personnelApproved, notes: r.notes, status: DURUM_ORJ[r.status],
    created_at: lt(r.createdAt), updated_at: lt(r.updatedAt), deleted_at: null,
    personnel_name_normalized: kucuk(r.personnelName), company_title_normalized: kucuk(r.companyTitle), personnel_tc_normalized: r.personnelNationalId,
    company_sgk_number_normalized: r.sgkNo, company_sgk_digits: r.sgkNo ? r.sgkNo.replace(/\D/g, "") : null,
  };
}

/** Detay sayfası: kiracının silinmemiş sözleşmesi */
export async function sozlesmeGetir(tenantId: number, id: number) {
  const [r] = await db.select().from(c).where(and(eq(c.id, id), tabani(tenantId)));
  return r ?? null;
}

export async function sozlesmeListesi(tenantId: number, p: URLSearchParams) {
  const al = (k: string) => (p.get(k) ?? "").trim();
  const start = Math.max(0, Number(p.get("start")) || 0), length = Math.min(500, Math.max(1, Number(p.get("length")) || 25));
  const k: (SQL | undefined)[] = [tabani(tenantId)];
  const durum = ORJ_DURUM[al("status")];
  if (al("status") && durum) k.push(eq(c.status, durum));
  const filtre = ORJ_DURUM[al("status_filter")];
  if (al("status_filter") && filtre) k.push(eq(c.status, filtre));
  if (al("contract_id")) k.push(ilike(c.contractNo, benzer(al("contract_id"))));
  if (al("company_title")) k.push(or(ilike(c.companyTitle, benzer(al("company_title"))), ilike(c.sgkNo, benzer(al("company_title")))));
  if (al("personnel_query")) k.push(or(ilike(c.personnelName, benzer(al("personnel_query"))), ilike(c.personnelNationalId, benzer(al("personnel_query")))));
  if (/^\d{4}-\d{2}-\d{2}$/.test(al("start_date_min"))) k.push(gte(c.startDate, al("start_date_min")));
  if (/^\d{4}-\d{2}-\d{2}$/.test(al("end_date_max"))) k.push(lte(c.endDate, al("end_date_max")));
  if (al("equipment_state") === "has") k.push(sql`${c.equipment} <> '{}'::jsonb`);
  if (al("equipment_state") === "none") k.push(sql`${c.equipment} = '{}'::jsonb`);
  if (al("company_approved") === "1" || al("company_approved") === "0") k.push(eq(c.companyApproved, al("company_approved") === "1"));
  if (al("personnel_approved") === "1" || al("personnel_approved") === "0") k.push(eq(c.personnelApproved, al("personnel_approved") === "1"));
  const w = and(...k);
  const [[{ toplam }], [{ suzulen }], rows] = await Promise.all([
    db.select({ toplam: count() }).from(c).where(tabani(tenantId)),
    db.select({ suzulen: count() }).from(c).where(w),
    db.select().from(c).where(w).orderBy(desc(c.id)).limit(length).offset(start),
  ]);
  return {
    draw: Number(p.get("draw")) || 0, recordsTotal: toplam, recordsFiltered: suzulen,
    data: rows.map(sozlesmeJson),
  };
}

export async function durumSayilari(tenantId: number) {
  const r = await db.select({ s: c.status, n: count() }).from(c).where(tabani(tenantId)).groupBy(c.status);
  const data: Record<string, number> = { all: r.reduce((t, x) => t + x.n, 0) };
  for (const x of r) data[DURUM_ORJ[x.s]] = x.n;
  return data;
}

export async function sozlesmeSil(tenantId: number, userId: number, id: number) {
  const [r] = await db.update(c).set({ deletedAt: new Date() }).where(and(eq(c.id, id), tabani(tenantId))).returning({ id: c.id });
  if (!r) return false;
  await audit({ tenantId, entityType: "isg_contract", entityId: id, action: "deleted", actorUserId: userId });
  return true;
}

/** Orijinal PUT /api/isg-katip/{id} (düzenleme formu). Alan sınırları formdaki maxlength'lerle aynı. */
export async function sozlesmeGuncelle(tenantId: number, userId: number, id: number, g: Record<string, unknown>) {
  const errors: Record<string, string[]> = {};
  const metin = (k: string, max: number) => {
    const v = g[k];
    if (v == null || v === "") return null;
    if (typeof v !== "string") { errors[k] = ["Geçersiz değer."]; return null; }
    if (v.length > max) errors[k] = [`En fazla ${max} karakter olabilir.`];
    return v.trim() || null;
  };
  const tarih = (k: string) => {
    const v = g[k];
    if (v == null || v === "") return null;
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) { errors[k] = ["Geçerli bir tarih giriniz."]; return null; }
    return v;
  };
  const durum = ORJ_DURUM[String(g.status ?? "")];
  if (!durum) errors.status = ["Seçilen durum geçersiz."];
  const wc = g.worker_count;
  if (wc != null && wc !== "" && !(Number.isInteger(Number(wc)) && Number(wc) >= 0)) errors.worker_count = ["Çalışan sayısı tam sayı olmalıdır."];
  const v = {
    companyTitle: metin("company_title", 255), sgkNo: metin("company_sgk_number", 50), city: metin("city", 100),
    workerCount: wc == null || wc === "" ? null : Number(wc), dangerClass: metin("danger_class", 50), naceCode: metin("nace_code", 50),
    personnelName: metin("personnel_name", 255), personnelNationalId: metin("personnel_tc", 20), startDate: tarih("start_date"), endDate: tarih("end_date"),
    companyApproved: !!g.company_approved, personnelApproved: !!g.personnel_approved, notes: metin("notes", 5000),
  };
  if (v.startDate && v.endDate && v.endDate < v.startDate) errors.end_date = ["Bitiş tarihi başlangıç tarihinden önce olamaz."];
  if (Object.keys(errors).length) return { durum: 422, json: { success: false, message: Object.values(errors)[0][0], errors } };
  const [r] = await db.update(c).set({ ...v, companyTitle: v.companyTitle ?? "", status: durum, updatedAt: new Date() }).where(and(eq(c.id, id), tabani(tenantId))).returning();
  if (!r) return { durum: 404, json: { success: false, message: "Sözleşme bulunamadı." } };
  await audit({ tenantId, entityType: "isg_contract", entityId: id, action: "updated", actorUserId: userId });
  return { durum: 200, json: { success: true, message: "Sözleşme güncellendi", data: sozlesmeJson(r) } };
}

/* ───────── Ayarlar: ekipman türü ↔ departman (orijinal GET/PUT /api/isg-katip/settings) ───────── */
const em = schema.isgEquipmentMatches, dp = schema.departments;
/** MySQL unicode_ci sırası: İ→I, ı "i"den sonra; diğer Türkçe harfler tabanına katlanır. */
const trSira = (s: string) => s.replace(/İ/g, "I").replace(/ı/g, "i￿").replace(/[şŞğĞüÜöÖçÇ]/g, (x) => "ssgguuoocc"["şŞğĞüÜöÖçÇ".indexOf(x)]).toLowerCase();
const istSaat = (d: Date) => new Date(d.getTime() + 3 * 3600e3).toISOString().slice(0, 19).replace("T", " ");

/** Sözleşmelerdeki ekipman türlerinden eksik eşleştirme satırlarını oluşturur; kaç tane eklendiğini döndürür. */
async function ekipmanEsitle(tenantId: number) {
  const s = await db.select({ e: c.equipment }).from(c).where(tabani(tenantId));
  const adlar = [...new Set(s.flatMap((x) => Object.keys(x.e ?? {})).map((x) => x.trim()).filter(Boolean))];
  if (!adlar.length) return 0;
  const r = await db.insert(em).values(adlar.map((equipmentName) => ({ tenantId, equipmentName }))).onConflictDoNothing().returning({ id: em.id });
  return r.length;
}

export async function ayarlarGetir(tenantId: number) {
  const eklenen = await ekipmanEsitle(tenantId);
  const [matches, deps] = await Promise.all([
    db.select().from(em).where(eq(em.tenantId, tenantId)).orderBy(em.id),
    db.select({ id: dp.id, name: dp.name, code: dp.code }).from(dp).where(and(eq(dp.tenantId, tenantId), isNull(dp.deletedAt), eq(dp.isActive, true))),
  ]);
  deps.sort((a, b) => (trSira(a.name) < trSira(b.name) ? -1 : trSira(a.name) > trSira(b.name) ? 1 : 0));
  return {
    matches: matches.map((m) => ({ id: m.id, equipment_name: m.equipmentName, department_ids: m.departmentIds, created_at: lt(m.createdAt), updated_at: lt(m.updatedAt) })),
    departments: deps,
    last_equipment_sync: { at: istSaat(new Date()), count: eklenen },
  };
}

/** PUT gövdesi {matches:[{id, department_ids:[…]}]}; hatalar orijinal biçimde "matches.N.department_ids" anahtarıyla. */
export async function ayarlarKaydet(tenantId: number, userId: number, govde: unknown) {
  const liste = (govde as { matches?: unknown })?.matches;
  if (!Array.isArray(liste)) return { durum: 422, json: { success: false, message: "Geçersiz veri.", errors: { matches: ["Eşleştirme listesi gerekli."] } } };
  const [gecerliDep, kayitlar] = await Promise.all([
    db.select({ id: dp.id }).from(dp).where(and(eq(dp.tenantId, tenantId), isNull(dp.deletedAt))),
    db.select({ id: em.id }).from(em).where(eq(em.tenantId, tenantId)),
  ]);
  const depSet = new Set(gecerliDep.map((x) => x.id)), kayitSet = new Set(kayitlar.map((x) => x.id));
  const errors: Record<string, string[]> = {};
  const temiz: { id: number; ids: number[] }[] = [];
  liste.forEach((m: { id?: unknown; department_ids?: unknown }, i) => {
    const id = Number(m?.id);
    if (!kayitSet.has(id)) { errors[`matches.${i}.id`] = ["Seçilen eşleştirme geçersiz."]; return; }
    const ids = Array.isArray(m.department_ids) ? m.department_ids.map(Number) : null;
    if (!ids || ids.some((x) => !depSet.has(x))) { errors[`matches.${i}.department_ids`] = ["Seçilen departman geçersiz."]; return; }
    temiz.push({ id, ids: [...new Set(ids)] });
  });
  if (Object.keys(errors).length) return { durum: 422, json: { success: false, message: "Lütfen işaretli alanları düzeltin.", errors } };
  for (const t of temiz) await db.update(em).set({ departmentIds: t.ids, updatedAt: new Date() }).where(and(eq(em.id, t.id), eq(em.tenantId, tenantId)));
  await audit({ tenantId, entityType: "isg_equipment_match", entityId: 0, action: "updated", actorUserId: userId, meta: { matches: temiz } });
  return { durum: 200, json: { success: true, message: "Ekipman eşleştirmeleri kaydedildi." } };
}
