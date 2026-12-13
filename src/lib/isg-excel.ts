import "server-only";
/* Orijinal /api/isg-excel/{parse, parse-status, parse-chunk, save-chunk} karşılığı.
   Orijinal dosyayı kuyrukta okuyup 1000 satırlık parçalar halinde sunuyor; burada dosya yüklenirken hemen okunur,
   önizleme oturumu sunucu belleğinde 90 dk tutulur (istemcinin "yarım kalan aktarım" süresiyle aynı). */
import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import ExcelJS from "exceljs";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { HEADER_MAP, statusFromText, type IsgStatus } from "@/lib/isg";
import { DURUM_ORJ } from "@/lib/isg-katip-api";

export const PARCA = 1000;
const OMUR = 90 * 60 * 1000;

type Satir = {
  row: number; contractNo: string; companyTitle: string; sgkNo: string | null; city: string | null; workerCount: number | null;
  dangerClass: string | null; naceCode: string | null; personnelName: string | null; personnelNationalId: string | null;
  startDate: string | null; endDate: string | null; status: IsgStatus; statusRaw: string | null;
  companyApproved: boolean; personnelApproved: boolean; equipment: Record<string, number>;
};
type Oturum = { tenantId: number; userId: number; satirlar: Satir[]; mevcut: Set<string>; zaman: number; basliklar: string[] };
const g = globalThis as unknown as { __isgExcel?: Map<string, Oturum> };
const oturumlar = (g.__isgExcel ??= new Map<string, Oturum>());
const temizle = () => { const s = Date.now(); for (const [k, o] of oturumlar) if (s - o.zaman > OMUR) oturumlar.delete(k); };
const oturum = (id: string, tenantId: number) => { temizle(); const o = oturumlar.get(id); return o && o.tenantId === tenantId ? o : null; };

const hucre = (v: ExcelJS.CellValue): string => {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object" && "text" in v) return String(v.text);
  if (typeof v === "object" && "result" in v) return String(v.result ?? "");
  if (typeof v === "object" && "richText" in v) return v.richText.map((r) => r.text).join("");
  return String(v).trim();
};
const tarih = (s: string) => (/^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : /^\d{2}[./]\d{2}[./]\d{4}/.test(s) ? s.slice(0, 10).split(/[./]/).reverse().join("-") : null);
/** "Asansör (2), Tesisat" / "Asansör x2; Tesisat" → {Asansör: 2, Tesisat: 1} */
const ekipman = (s: string) => {
  const o: Record<string, number> = {};
  for (const p of s.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)) {
    const m = p.match(/^(.*?)\s*(?:\((\d+)\)|[x×]\s*(\d+))$/i);
    const ad = (m ? m[1] : p).trim(), n = m ? Number(m[2] ?? m[3]) : 1;
    if (ad) o[ad] = (o[ad] ?? 0) + n;
  }
  return o;
};
const BASLIK: [RegExp, string][] = [...HEADER_MAP, [/ekipman/i, "equipment"]];
const hata = (message: string, errors?: Record<string, string[]>, durum = 422) => ({ durum, json: { success: false, message, ...(errors ? { errors } : {}) } });

export async function excelOku(tenantId: number, userId: number, f: FormDataEntryValue | null) {
  if (!f || typeof f === "string") return hata("Excel dosyası seçin.", { file: ["Excel dosyası seçin."] });
  if (!/\.(xlsx|xls)$/i.test(f.name)) return hata("Sadece .xlsx veya .xls dosyası yüklenebilir", { file: ["Sadece .xlsx veya .xls dosyası yüklenebilir"] });
  if (f.size > 50 * 1024 * 1024) return hata("Dosya 50 MB'tan büyük olamaz.", { file: ["Dosya 50 MB'tan büyük olamaz."] });
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(await f.arrayBuffer()); } catch { return hata("Dosya okunamadı. İSG Katip'ten indirilen .xlsx dosyasını yükleyin.", { file: ["Dosya okunamadı."] }); }
  const ws = wb.worksheets[0];
  if (!ws) return hata("Dosyada sayfa bulunamadı.", { file: ["Dosyada sayfa bulunamadı."] });
  let bas = 1;
  for (let r = 1; r <= Math.min(10, ws.rowCount); r++) if (JSON.stringify(ws.getRow(r).values ?? "").toLocaleLowerCase("tr").includes("sözleşme")) { bas = r; break; }
  const sutun: Record<number, string> = {}, basliklar: string[] = [];
  ws.getRow(bas).eachCell((c, i) => { const t = hucre(c.value); basliklar.push(t); const m = BASLIK.find(([re]) => re.test(t) || re.test(t.toLocaleLowerCase("tr"))); if (m && !Object.values(sutun).includes(m[1])) sutun[i] = m[1]; });
  if (!Object.values(sutun).includes("contractNo")) return { durum: 200, json: { success: true, session: oturumAc(tenantId, userId, [], new Set(), basliklar, true) } };
  const satirlar: Satir[] = [];
  for (let r = bas + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r); const o: Record<string, string> = {};
    for (const [i, k] of Object.entries(sutun)) o[k] = hucre(row.getCell(Number(i)).value);
    if (!o.contractNo) continue;
    satirlar.push({
      row: r, contractNo: o.contractNo, companyTitle: o.companyTitle || "—", sgkNo: o.sgkNo || null, city: o.city || null, workerCount: Number(o.workerCount) || null,
      dangerClass: o.dangerClass || null, naceCode: o.naceCode || null, personnelName: o.personnelName || null,
      personnelNationalId: /^\d{11}$/.test(o.personnelNationalId ?? "") ? o.personnelNationalId : null,
      startDate: tarih(o.startDate ?? ""), endDate: tarih(o.endDate ?? ""), status: o.status ? statusFromText(o.status) : "ongoing", statusRaw: o.status || null,
      companyApproved: /evet|onay/i.test(o.companyApproved ?? ""), personnelApproved: /evet|onay/i.test(o.personnelApproved ?? ""), equipment: ekipman(o.equipment ?? ""),
    });
  }
  const c = schema.isgContracts, nolar = [...new Set(satirlar.map((s) => s.contractNo))];
  const mevcut = new Set<string>();
  for (let i = 0; i < nolar.length; i += 1000) {
    const r = await db.select({ no: c.contractNo }).from(c).where(and(eq(c.tenantId, tenantId), isNull(c.deletedAt), inArray(c.contractNo, nolar.slice(i, i + 1000))));
    r.forEach((x) => mevcut.add(x.no));
  }
  return { durum: 200, json: { success: true, session: oturumAc(tenantId, userId, satirlar, mevcut, basliklar) } };
}
function oturumAc(tenantId: number, userId: number, satirlar: Satir[], mevcut: Set<string>, basliklar: string[], sutunYok = false) {
  const id = randomUUID();
  oturumlar.set(id, { tenantId, userId, satirlar, mevcut, zaman: Date.now(), basliklar: sutunYok ? basliklar : [] });
  return id;
}

export function okumaDurumu(tenantId: number, id: string) {
  const o = oturum(id, tenantId);
  if (!o) return hata("Önizleme oturumu bulunamadı", undefined, 404);
  if (o.basliklar.length) return { durum: 200, json: { success: true, durum: "hata", mesaj: "Sözleşme ID sütunu bulunamadı.", basliklar: o.basliklar, okunan: 0, tahmini_toplam: 0 } };
  const n = o.satirlar.length, yeni = o.satirlar.filter((s) => !o.mevcut.has(s.contractNo)).length;
  return { durum: 200, json: { success: true, durum: "bitti", okunan: n, tahmini_toplam: n, toplam: n, parca_sayisi: Math.ceil(n / PARCA), yeni, guncellenecek: n - yeni } };
}

export function parca(tenantId: number, id: string, i: number) {
  const o = oturum(id, tenantId);
  if (!o) return hata("Önizleme süresi doldu", undefined, 404);
  const data = o.satirlar.slice(i * PARCA, (i + 1) * PARCA).map((s) => ({
    row: s.row, contract_id: s.contractNo, company_title: s.companyTitle, company_sgk_number: s.sgkNo, personnel_name: s.personnelName, personnel_tc: s.personnelNationalId,
    city: s.city, danger_class: s.dangerClass, start_date: s.startDate, end_date: s.endDate, status: DURUM_ORJ[s.status], status_raw: s.statusRaw,
    equipments: Object.entries(s.equipment).map(([name, count]) => ({ name, count })), exists: o.mevcut.has(s.contractNo),
  }));
  return { durum: 200, json: { success: true, data } };
}

export async function parcaKaydet(tenantId: number, userId: number, govde: { session?: string; chunk?: number; contracts?: { row: number }[]; is_last?: boolean }) {
  const o = oturum(String(govde?.session ?? ""), tenantId);
  if (!o) return hata("Önizleme süresi doldu", { session: ["Önizleme süresi doldu"] });
  const istenen = new Set((govde.contracts ?? []).map((x) => Number(x.row)));
  const satirlar = o.satirlar.slice(Number(govde.chunk) * PARCA, (Number(govde.chunk) + 1) * PARCA).filter((s) => istenen.has(s.row));
  const c = schema.isgContracts;
  let imported = 0, updated = 0;
  const error_items: { row: number; reason: string }[] = [];
  for (const s of satirlar) {
    try {
      const [u] = s.personnelNationalId ? await db.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.tenantId, tenantId), eq(schema.users.nationalId, s.personnelNationalId))) : [];
      const [f] = s.sgkNo ? await db.select({ id: schema.companies.id }).from(schema.companies).where(and(eq(schema.companies.tenantId, tenantId), eq(schema.companies.sgkNo, s.sgkNo))) : [];
      const v = {
        tenantId, contractNo: s.contractNo, status: s.status, companyTitle: s.companyTitle, sgkNo: s.sgkNo, city: s.city, workerCount: s.workerCount, dangerClass: s.dangerClass,
        naceCode: s.naceCode, personnelName: s.personnelName, personnelNationalId: s.personnelNationalId, startDate: s.startDate, endDate: s.endDate,
        companyApproved: s.companyApproved, personnelApproved: s.personnelApproved, equipment: s.equipment, ...(u ? { userId: u.id } : {}), ...(f ? { companyId: f.id } : {}),
      };
      const [ex] = await db.select({ id: c.id }).from(c).where(and(eq(c.tenantId, tenantId), eq(c.contractNo, s.contractNo), isNull(c.deletedAt)));
      if (ex) { await db.update(c).set({ ...v, updatedAt: new Date() }).where(eq(c.id, ex.id)); updated++; }
      else { await db.insert(c).values(v); imported++; o.mevcut.add(s.contractNo); }
    } catch (e) { error_items.push({ row: s.row, reason: (e as Error).message.slice(0, 200) }); }
  }
  if (govde.is_last) {
    const adlar = [...new Set(o.satirlar.flatMap((s) => Object.keys(s.equipment)))];
    if (adlar.length) await db.insert(schema.isgEquipmentMatches).values(adlar.map((equipmentName) => ({ tenantId, equipmentName }))).onConflictDoNothing();
    await audit({ tenantId, entityType: "isg_contract", entityId: 0, action: "imported", actorUserId: userId, meta: { total: o.satirlar.length } });
  }
  return { durum: 200, json: { success: true, imported, updated, error_items } };
}
