import "server-only";
import { and, asc, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CurrentUser } from "@/lib/auth/session";
import { localDate } from "@/lib/utils";

/* Firma yetkilisi (portal) ekranlarının verisi: orijinal /api/my-offers, /api/my-reports, /api/my-reports/vade,
   /admin/my-work-orders/list, /api/my-reports/stats ve /api/my-dashboard yanıtlarıyla aynı biçim.
   Her sorgu yalnız yetkilinin bağlı olduğu firmalarla sınırlıdır. */

type U = NonNullable<CurrentUser>;
const O = schema.offers, R = schema.reports, W = schema.workOrders, C = schema.companies, B = schema.companyBranches, US = schema.users, P = schema.products;

export async function firmaIdleri(u: U): Promise<number[]> {
  const ek = await db.select({ c: schema.userCompanies.companyId }).from(schema.userCompanies).where(eq(schema.userCompanies.userId, u.id));
  const s = new Set<number>(ek.map((x) => x.c));
  if (u.companyId) s.add(u.companyId);
  return s.size ? [...s] : [-1];
}

export const trTarih = (iso: string | null | undefined) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : null);
const isoGun = (d: Date | null | undefined) => (d ? localDate(d) : null);
const para = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const tl = (v: string | number | null | undefined) => `${para.format(Number(v ?? 0))} TL`;
export const kalanGun = (iso: string) => Math.round((Date.parse(iso + "T00:00:00Z") - Date.parse(localDate() + "T00:00:00Z")) / 86400000);

export type Sorgu = { start?: string; length?: string; search?: string; [k: string]: string | undefined };
const sayfa = (q: Sorgu) => ({ start: Math.max(0, Number(q.start) || 0), length: Math.min(100, Math.max(1, Number(q.length) || 25)) });
const ara = (q: Sorgu) => (q.search ?? "").trim().toLocaleLowerCase("tr");
const icerir = (aranan: string, ...v: (string | null | undefined)[]) => !aranan || v.some((x) => (x ?? "").toLocaleLowerCase("tr").includes(aranan));
const paketle = <T,>(tum: T[], suz: T[], q: Sorgu) => { const p = sayfa(q); return { success: true, data: suz.slice(p.start, p.start + p.length), recordsTotal: tum.length, recordsFiltered: suz.length }; };

/* ───────── Teklifler ───────── */
export const TEKLIF_METIN: Record<string, string> = { draft: "Taslak", sent: "Gönderildi", approved: "Onaylandı", rejected: "Reddedildi", expired: "Süresi Doldu" };

export async function teklifSatirlari(u: U) {
  const ids = await firmaIdleri(u);
  const rows = await db.select({ o: O, firma: C.name, sube: B.name, kisi: US.name }).from(O)
    .innerJoin(C, eq(C.id, O.companyId)).leftJoin(B, eq(B.id, O.branchId)).leftJoin(US, eq(US.id, O.preparedBy))
    .where(and(eq(O.tenantId, u.tenantId), inArray(O.companyId, ids), isNull(O.deletedAt), ne(O.status, "draft")))
    .orderBy(desc(O.offerDate), desc(O.id));
  const bugun = localDate();
  return rows.map(({ o, firma, sube, kisi }) => {
    const suresiDoldu = o.status === "sent" && o.validUntil < bugun;
    const karar = o.status === "sent" && !suresiDoldu;
    return {
      id: o.id, no: o.no, baslik: o.no, altbaslik: null, firma, sube: sube ?? null, kisi: kisi ?? "-",
      tarih: trTarih(o.offerDate), tarih_iso: o.offerDate, valid_until: trTarih(o.validUntil), tutar: tl(o.total),
      durum: o.status, durum_metin: TEKLIF_METIN[o.status] ?? o.status,
      detay_url: `/admin/my-offers/${o.id}`, pdf_url: `/admin/my-offers/${o.id}/pdf/download`,
      can_approve: karar && u.can("offers.approve_own"), can_reject: karar && u.can("offers.reject_own"), is_expired: suresiDoldu,
    };
  });
}
export async function teklifListe(u: U, q: Sorgu) {
  const tum = await teklifSatirlari(u), a = ara(q);
  const suz = tum.filter((r) => icerir(a, r.no, r.kisi, r.firma) && (!q.status || (q.status === "expired" ? r.is_expired : q.status === "sent" ? r.durum === "sent" && !r.is_expired : r.durum === q.status)));
  return paketle(tum, suz, q);
}

/* ───────── Raporlar ───────── */
export const SONUC_METIN: Record<string, string> = { suitable: "Uygun", unsuitable: "Uygun Değil", conditional: "Şartlı Uygun", pending: "Beklemede" };
const ITIRAZ_KOD: Record<string, string> = { open: "open", revision_pending: "accepted", resolved: "resolved", rejected: "dismissed", withdrawn: "withdrawn" };

/** Firmaya açık raporlar: onay süreci tamamlanmış, iptal/silinmemiş */
export async function raporKayitlari(u: U) {
  const ids = await firmaIdleri(u);
  return db.select({ r: R, firma: C.name, hizmet: P.serviceName, isEmri: W.no, kisi: US.name }).from(R)
    .innerJoin(C, eq(C.id, R.companyId)).innerJoin(P, eq(P.id, R.productId)).innerJoin(W, eq(W.id, R.workOrderId)).leftJoin(US, eq(US.id, R.assignedUserId))
    .where(and(eq(R.tenantId, u.tenantId), inArray(R.companyId, ids), isNull(R.deletedAt), isNull(R.cancelledAt), eq(R.status, "completed")))
    .orderBy(desc(R.reportDate), desc(R.id));
}
/** Orijinalde rapor "tarih"i muayene tarihidir (yoksa rapor tarihi) */
export const raporTarihi = (r: typeof R.$inferSelect) => isoGun(r.inspectionAt) ?? r.reportDate;

async function sonItirazlar(u: U, raporIdleri: number[]) {
  if (!raporIdleri.length) return new Map<number, string>();
  const rows = await db.select({ rid: schema.reportAppeals.reportId, s: schema.reportAppeals.status }).from(schema.reportAppeals)
    .where(and(eq(schema.reportAppeals.tenantId, u.tenantId), inArray(schema.reportAppeals.reportId, raporIdleri))).orderBy(asc(schema.reportAppeals.id));
  const m = new Map<number, string>();
  rows.forEach((x) => m.set(x.rid, ITIRAZ_KOD[x.s] ?? x.s));
  return m;
}

export async function raporSatirlari(u: U) {
  const rows = await raporKayitlari(u);
  const itiraz = await sonItirazlar(u, rows.map((x) => x.r.id));
  return rows.map(({ r, firma, hizmet, isEmri, kisi }) => {
    const t = raporTarihi(r);
    return {
      id: r.id, no: r.no, baslik: r.no, altbaslik: isEmri, hizmet, firma, sube: null, kisi: kisi ?? "-",
      tarih: trTarih(t), tarih_iso: t, sonraki_tarih: trTarih(r.nextInspectionDate), sonraki_tarih_iso: r.nextInspectionDate,
      sonuc: r.result, durum: r.result, durum_metin: SONUC_METIN[r.result], itiraz_durum: itiraz.get(r.id) ?? null,
      has_pdf: true, detay_url: `/admin/my-reports/${r.id}`,
    };
  });
}
export function vadeKovasi(gun: number) {
  return gun < 0 ? "gecmis" : gun <= 30 ? "30" : gun <= 60 ? "60" : gun <= 90 ? "90" : "sonra";
}
export async function raporListe(u: U, q: Sorgu) {
  const tum = await raporSatirlari(u), a = ara(q);
  const suz = tum.filter((r) => icerir(a, r.no, r.hizmet, r.altbaslik)
    && (!q.result || r.sonuc === q.result)
    && (!q.vade || (r.sonraki_tarih_iso != null && vadeKovasi(kalanGun(r.sonraki_tarih_iso)) === q.vade))
    && (!q.date_from || (r.tarih_iso ?? "") >= q.date_from) && (!q.date_to || (r.tarih_iso ?? "") <= q.date_to));
  return paketle(tum, suz, q);
}

const sonAylar = (n: number) => {
  const d = new Date(), out: string[] = [];
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`); }
  return out;
};

export async function raporOzeti(u: U) {
  const rows = await raporKayitlari(u);
  const say = (k: string) => rows.filter((x) => x.r.result === k).length;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.reportAppeals)
    .where(and(eq(schema.reportAppeals.tenantId, u.tenantId), inArray(schema.reportAppeals.companyId, await firmaIdleri(u)), eq(schema.reportAppeals.status, "open")));
  const monthly: Record<string, Record<string, number> | never[]> = {};
  for (const ay of sonAylar(6)) {
    const m: Record<string, number> = {};
    rows.filter((x) => (raporTarihi(x.r) ?? "").startsWith(ay)).forEach((x) => { m[x.r.result] = (m[x.r.result] ?? 0) + 1; });
    monthly[ay] = Object.keys(m).length ? m : [];
  }
  return { total: rows.length, suitable: say("suitable"), unsuitable: say("unsuitable"), conditional: say("conditional"), pending: say("pending"), open_appeals: n, monthly };
}

/* ───────── Vade takvimi ───────── */
const KOVA_METIN: Record<string, string> = { gecmis: "Gecikmiş", "30": "30 gün içinde", "60": "31-60 gün", "90": "61-90 gün", sonra: "90 günden sonra" };
const KOVA_ROZET: Record<string, string> = { gecmis: "rejected", "30": "expired", "60": "pending", "90": "pending", sonra: "draft" };

/** Aynı ürün + seri numarası için yalnız en son onaylı rapor sayılır; seri no boşsa rapor olduğu gibi kalır */
export async function vadeSatirlari(u: U) {
  const rows = (await raporKayitlari(u)).filter((x) => x.r.nextInspectionDate);
  const enSon = new Map<string, (typeof rows)[number]>();
  const tekil: (typeof rows)[number][] = [];
  for (const x of rows) {
    const seri = (x.r.equipmentSerial ?? "").trim();
    if (!seri) { tekil.push(x); continue; }
    const k = `${x.r.productId}|${seri.toLocaleUpperCase("tr")}`;
    const o = enSon.get(k);
    if (!o || (raporTarihi(x.r) ?? "") > (raporTarihi(o.r) ?? "") || ((raporTarihi(x.r) ?? "") === (raporTarihi(o.r) ?? "") && x.r.id > o.r.id)) enSon.set(k, x);
  }
  return [...tekil, ...enSon.values()].map(({ r, hizmet }) => {
    const gun = kalanGun(r.nextInspectionDate!), kova = vadeKovasi(gun);
    const seri = r.equipmentSerial?.trim() || null, yer = r.equipmentLocation?.trim() || null;
    return {
      id: r.id, no: r.no, ad: hizmet, baslik: hizmet, altbaslik: [seri, yer].filter(Boolean).join(" · ") || null, hizmet, seri_no: seri, yer,
      ekipman_kimligi_yok: !seri, son_muayene: trTarih(raporTarihi(r)), tarih: trTarih(r.nextInspectionDate), sonraki_tarih: trTarih(r.nextInspectionDate),
      sonraki_tarih_iso: r.nextInspectionDate!, kalan_gun: gun, kova, kova_metin: KOVA_METIN[kova], durum: KOVA_ROZET[kova],
      durum_metin: gun < 0 ? `${-gun} gün gecikti` : gun === 0 ? "Bugün" : `${gun} gün kaldı`, detay_url: `/admin/my-reports/${r.id}`,
    };
  }).sort((a, b) => a.kalan_gun - b.kalan_gun || a.id - b.id);
}
export function vadeOzet(rows: { kova: string }[]) {
  const o = { gecmis: 0, "30": 0, "60": 0, "90": 0, sonra: 0, toplam: rows.length } as Record<string, number>;
  rows.forEach((r) => { o[r.kova]++; });
  return o;
}
export async function vadeListe(u: U, q: Sorgu) {
  const tum = await vadeSatirlari(u), a = ara(q);
  const suz = tum.filter((r) => icerir(a, r.no, r.ad, r.seri_no, r.yer) && (!q.durum || r.kova === q.durum));
  const p = paketle(tum, suz, q);
  // sonraki_tarih_iso yalnız iç sıralama/pano içindir; orijinal vade yanıtında yok
  return { ...p, data: p.data.map((x) => { const y: Partial<typeof x> = { ...x }; delete y.sonraki_tarih_iso; return y; }), ozet: vadeOzet(tum) };
}

/* ───────── İş emirleri ───────── */
export const isEmriDurum = (s: string) => (s === "completed" || s === "sent" ? "completed" : s === "cancelled" ? "cancelled" : "pending");
export const IS_EMRI_METIN: Record<string, string> = { completed: "Tamamlandı", pending: "Devam Ediyor", cancelled: "İptal Edildi" };

export async function isEmriSatirlari(u: U) {
  const ids = await firmaIdleri(u);
  const rows = await db.select({ w: W, firma: C.name, sube: B.name, kisi: US.name }).from(W)
    .innerJoin(C, eq(C.id, W.companyId)).leftJoin(B, eq(B.id, W.branchId)).leftJoin(US, eq(US.id, W.contactUserId))
    .where(and(eq(W.tenantId, u.tenantId), inArray(W.companyId, ids), isNull(W.deletedAt))).orderBy(desc(W.openedOn), desc(W.id));
  const say = rows.length ? await db.select({ w: R.workOrderId, n: sql<number>`count(*)::int` }).from(R)
    .where(and(inArray(R.workOrderId, rows.map((x) => x.w.id)), isNull(R.deletedAt), isNull(R.cancelledAt), eq(R.status, "completed"))).groupBy(R.workOrderId) : [];
  const n = new Map(say.map((x) => [x.w, x.n]));
  return rows.map(({ w, firma, sube, kisi }) => {
    const d = isEmriDurum(w.status);
    return {
      id: w.id, no: w.no, baslik: w.no, altbaslik: w.inspectionAddress, firma, sube: sube ?? null, kisi: kisi ?? "-",
      tarih: trTarih(w.openedOn), tarih_iso: w.openedOn, rapor_sayisi: n.get(w.id) ?? 0, tamamlandi: d === "completed",
      durum: d, durum_metin: IS_EMRI_METIN[d], detay_url: `/admin/my-work-orders/${w.id}`,
    };
  });
}
export async function isEmriListe(u: U, q: Sorgu) {
  const tum = await isEmriSatirlari(u), a = ara(q);
  const suz = tum.filter((r) => icerir(a, r.no, r.altbaslik) && (!q.status || r.durum === q.status));
  return paketle(tum, suz, q);
}

/* ───────── Gösterge paneli (/api/my-dashboard) ───────── */
export async function panoVerisi(u: U) {
  const [rap, vade, tek] = await Promise.all([raporKayitlari(u), vadeSatirlari(u), teklifSatirlari(u)]);
  const say = (k: string) => rap.filter((x) => x.r.result === k).length;
  const s = say("suitable"), un = say("unsuitable"), c = say("conditional"), basis = s + un + c;
  const yuzde = (n: number) => (basis ? Math.round((n * 100) / basis) : 0);
  const due = vade.filter((v) => v.kalan_gun >= 0 && v.kalan_gun <= 90);
  return {
    results: { suitable: s, unsuitable: un, conditional: c, pending: say("pending"), total: rap.length },
    rate: { basis, suitable_pct: yuzde(s), unsuitable_pct: yuzde(un), conditional_pct: yuzde(c) },
    monthly: sonAylar(12).map((period) => ({ period, count: rap.filter((x) => (raporTarihi(x.r) ?? "").startsWith(period)).length })),
    due: {
      window_days: 90, total: due.length, d30: due.filter((v) => v.kalan_gun <= 30).length,
      d60: due.filter((v) => v.kalan_gun > 30 && v.kalan_gun <= 60).length, d90: due.filter((v) => v.kalan_gun > 60).length,
      truncated: due.length > 6,
      items: due.slice(0, 6).map((v) => ({ id: v.id, ad: v.ad, seri_no: v.seri_no, tarih: v.sonraki_tarih_iso, kalan_gun: v.kalan_gun, detay_url: v.detay_url })),
    },
    offers: {
      total: tek.length, pending: tek.filter((t) => t.durum === "sent" && !t.is_expired).length, approved: tek.filter((t) => t.durum === "approved").length,
      rejected: tek.filter((t) => t.durum === "rejected").length, expired: tek.filter((t) => t.is_expired || t.durum === "expired").length,
    },
  };
}
