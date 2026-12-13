import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { CITIES } from "@/lib/tr-cities";

/* Orijinal /admin/analytics (Dönemsel Sistem Analizi) hesapları.
   Dönem kuralları orijinalden ölçüldü: ay ön ayarları takvim ayı sınırında, "Son 3/12 Ay" içinde bulunulan ay dahil,
   karşılaştırma dönemi aynı uzunlukta hemen öncesi (ay ön ayarlarında önceki takvim ayları), özel aralıkta tarihler ters ise yer değiştirir. */

export type Donem = "this_month" | "last_month" | "last_3_months" | "this_year" | "last_year" | "last_12_months" | "custom";
export const DONEMLER: [Donem, string][] = [["this_month", "Bu Ay"], ["last_month", "Geçen Ay"], ["last_3_months", "Son 3 Ay"], ["this_year", "Bu Yıl"], ["last_year", "Geçen Yıl"], ["last_12_months", "Son 12 Ay"]];
const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const AY_K = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
export const GUN_K = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

const iso = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m, d)); return t.toISOString().slice(0, 10); };
const ayBas = (y: number, m: number) => iso(y, m, 1);
const aySon = (y: number, m: number) => iso(y, m + 1, 0);
const gunEkle = (s: string, n: number) => { const t = new Date(s + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const gunFark = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
export const trTarih = (s: string) => s.split("-").reverse().join(".");
/** Europe/Istanbul takvim günü */
export const gun = (t: Date | string | null | undefined) => (t == null ? null : typeof t === "string" ? t.slice(0, 10) : new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(t));

export function donemCoz(q: { period?: string; from?: string; to?: string }, bugun: string) {
  const [y, m] = bugun.split("-").map(Number); const mo = m - 1;
  let period = (DONEMLER.some(([k]) => k === q.period) || q.period === "custom" ? q.period : "this_month") as Donem;
  let bas: string, son: string, onBas: string, onSon: string, etiket: string;
  const tarihOk = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
  if (period === "custom" && !(tarihOk(q.from) && tarihOk(q.to))) period = "this_month";
  const ayKaydir = (n: number) => { const t = new Date(Date.UTC(y, mo + n, 1)); return [t.getUTCFullYear(), t.getUTCMonth()] as const; };
  switch (period) {
    case "last_month": { const [a, b] = ayKaydir(-1), [c, d] = ayKaydir(-2); bas = ayBas(a, b); son = aySon(a, b); onBas = ayBas(c, d); onSon = aySon(c, d); etiket = `${AY[b]} ${a}`; break; }
    case "last_3_months": { const [a, b] = ayKaydir(-2), [c, d] = ayKaydir(-5), [e, f] = ayKaydir(-3); bas = ayBas(a, b); son = aySon(y, mo); onBas = ayBas(c, d); onSon = aySon(e, f); etiket = "Son 3 Ay"; break; }
    case "this_year": bas = iso(y, 0, 1); son = iso(y, 11, 31); onBas = iso(y - 1, 0, 1); onSon = iso(y - 1, 11, 31); etiket = String(y); break;
    case "last_year": bas = iso(y - 1, 0, 1); son = iso(y - 1, 11, 31); onBas = iso(y - 2, 0, 1); onSon = iso(y - 2, 11, 31); etiket = String(y - 1); break;
    case "last_12_months": { const [a, b] = ayKaydir(-11), [c, d] = ayKaydir(-23), [e, f] = ayKaydir(-12); bas = ayBas(a, b); son = aySon(y, mo); onBas = ayBas(c, d); onSon = aySon(e, f); etiket = "Son 12 Ay"; break; }
    case "custom": {
      [bas, son] = [q.from!, q.to!].sort();
      const n = gunFark(bas, son) + 1; onSon = gunEkle(bas, -1); onBas = gunEkle(onSon, -(n - 1));
      const [by, bm, bd] = bas.split("-").map(Number), [sy, sm, sd] = son.split("-").map(Number);
      etiket = by === sy ? `${bd} ${AY_K[bm - 1]} – ${sd} ${AY_K[sm - 1]} ${sy}` : `${bd} ${AY_K[bm - 1]} ${by} – ${sd} ${AY_K[sm - 1]} ${sy}`;
      break;
    }
    default: { const [c, d] = ayKaydir(-1); bas = ayBas(y, mo); son = aySon(y, mo); onBas = ayBas(c, d); onSon = aySon(c, d); etiket = `${AY[mo]} ${y}`; }
  }
  return { period, bas, son, onBas, onSon, etiket, gunSayisi: gunFark(bas, son) + 1, from: period === "custom" ? bas : "", to: period === "custom" ? son : "" };
}

export type Filtre = { sector_id?: number; company_id?: number; user_id?: number; product_id?: number; city?: string };
export const sayi = (n: number) => n.toLocaleString("tr-TR");
export const tl = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
/** "+33,3%" / "-100%" (tek ondalık, ",0" atılır) */
export const yuzdeDegisim = (cur: number, prev: number) => {
  const p = ((cur - prev) / prev) * 100;
  const s = (Math.round(p * 10) / 10).toLocaleString("tr-TR", { maximumFractionDigits: 1 });
  return (p > 0 ? "+" : "") + s + "%";
};
export const yuzde1 = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export async function analiz(tenantId: number, q: { period?: string; from?: string; to?: string }, f: Filtre, bugun: string) {
  const d = donemCoz(q, bugun);
  const ic = (g: string | null, a = d.bas, b = d.son) => !!g && g >= a && g <= b;
  const onc = (g: string | null) => ic(g, d.onBas, d.onSon);

  const firmalar = await db.select({ id: schema.companies.id, name: schema.companies.name, sectorId: schema.companies.sectorId, city: schema.companies.city })
    .from(schema.companies).where(and(eq(schema.companies.tenantId, tenantId), isNull(schema.companies.deletedAt)));
  const sektorler = await db.select({ id: schema.sectors.id, name: schema.sectors.name }).from(schema.sectors).where(eq(schema.sectors.tenantId, tenantId));
  const firmaMap = new Map(firmalar.map((c) => [c.id, c]));
  const firmaUygun = (cid: number | null) => {
    if (f.company_id && cid !== f.company_id) return false;
    if (!f.sector_id && !f.city) return true;
    const c = cid ? firmaMap.get(cid) : undefined;
    return !!c && (!f.sector_id || c.sectorId === f.sector_id) && (!f.city || c.city === f.city);
  };

  const R = schema.reports;
  const raporlarHam = await db.select({
    id: R.id, companyId: R.companyId, productId: R.productId, assigned: R.assignedUserId, status: R.status, result: R.result, woId: R.workOrderId,
    createdAt: R.createdAt, inspectionAt: R.inspectionAt, inspectionEndAt: R.inspectionEndAt, inspectorApprovedAt: R.inspectorApprovedAt, approvedAt: R.approvedAt,
    tutar: schema.workOrderItems.unitPrice,
  }).from(R).leftJoin(schema.workOrderItems, eq(schema.workOrderItems.id, R.workOrderItemId))
    .where(and(eq(R.tenantId, tenantId), isNull(R.deletedAt), isNull(R.cancelledAt)));
  const raporlar = raporlarHam.filter((r) => firmaUygun(r.companyId) && (!f.product_id || r.productId === f.product_id) && (!f.user_id || r.assigned === f.user_id))
    .map((r) => ({ ...r, cr: gun(r.createdAt), ins: gun(r.inspectionAt), tutar: Number(r.tutar ?? 0) }));

  const O = schema.offers;
  let teklifler = (await db.select({ id: O.id, companyId: O.companyId, status: O.status, subtotal: O.subtotal, preparedBy: O.preparedBy, offerDate: O.offerDate, createdAt: O.createdAt })
    .from(O).where(and(eq(O.tenantId, tenantId), isNull(O.deletedAt)))).filter((o) => firmaUygun(o.companyId) && (!f.user_id || o.preparedBy === f.user_id));
  if (f.product_id && teklifler.length) {
    const ids = new Set((await db.select({ id: schema.offerItems.offerId }).from(schema.offerItems).where(and(inArray(schema.offerItems.offerId, teklifler.map((o) => o.id)), eq(schema.offerItems.productId, f.product_id)))).map((x) => x.id));
    teklifler = teklifler.filter((o) => ids.has(o.id));
  }
  const tk = teklifler.map((o) => ({ ...o, g: gun(o.offerDate), tutar: Number(o.subtotal ?? 0), onay: o.status === "approved" }));

  const W = schema.workOrders;
  let isEmirleri = (await db.select({ id: W.id, companyId: W.companyId, status: W.status, openedOn: W.openedOn, createdAt: W.createdAt, completedAt: W.completedAt })
    .from(W).where(and(eq(W.tenantId, tenantId), isNull(W.deletedAt)))).filter((w) => firmaUygun(w.companyId));
  if (f.product_id && isEmirleri.length) {
    const ids = new Set((await db.select({ id: schema.workOrderItems.workOrderId }).from(schema.workOrderItems).where(and(inArray(schema.workOrderItems.workOrderId, isEmirleri.map((w) => w.id)), eq(schema.workOrderItems.productId, f.product_id)))).map((x) => x.id));
    isEmirleri = isEmirleri.filter((w) => ids.has(w.id));
  }
  if (f.user_id) { const ids = new Set(raporlarHam.filter((r) => r.assigned === f.user_id).map((r) => r.woId)); isEmirleri = isEmirleri.filter((w) => ids.has(w.id)); }
  const ie = isEmirleri.map((w) => ({ ...w, g: gun(w.openedOn ?? w.createdAt), kapanis: gun(w.completedAt) }));

  // ---- kartlar
  const tkD = tk.filter((o) => ic(o.g)), tkO = tk.filter((o) => onc(o.g));
  const ieD = ie.filter((w) => ic(w.g)), ieO = ie.filter((w) => onc(w.g));
  const ieTam = ieD.filter((w) => w.status === "completed").length;
  const rpD = raporlar.filter((r) => ic(r.cr)), rpO = raporlar.filter((r) => onc(r.cr));
  const muD = raporlar.filter((r) => ic(r.ins)), muO = raporlar.filter((r) => onc(r.ins));

  // ---- huni
  const onayD = tkD.filter((o) => o.onay);
  const huniSay = [tkD.length, onayD.length, ieD.length, rpD.length, muD.length];
  const huniMax = Math.max(1, ...huniSay);

  // ---- hız
  // Orijinal: muayene süresi = bitiş − başlangıç; bitiş yoksa ürünün muayene süresi (orijinalde 120+120+60+90 → "4 ölçüm · 98 dk")
  const urunSure = new Map((await db.select({ id: schema.products.id, dk: schema.products.inspectionDurationMin }).from(schema.products).where(eq(schema.products.tenantId, tenantId))).map((p) => [p.id, p.dk]));
  const sureler = muD.map((r) => (r.inspectionAt && r.inspectionEndAt && +r.inspectionEndAt > +r.inspectionAt ? (+r.inspectionEndAt - +r.inspectionAt) / 6e4 : r.productId != null ? urunSure.get(r.productId) ?? null : null))
    .filter((x): x is number => x != null && x > 0);
  const kapanan = ie.filter((w) => ic(w.kapanis) && w.g);
  const kapanisGun = kapanan.map((w) => gunFark(w.g!, w.kapanis!));
  const onaylanan = raporlar.filter((r) => r.approvedAt && ic(gun(r.approvedAt)) && r.inspectorApprovedAt);
  const onaySaat = onaylanan.map((r) => (+r.approvedAt! - +r.inspectorApprovedAt!) / 36e5);
  const ort = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const onayBekleyen = raporlar.filter((r) => r.status === "inspector_pending" || r.status === "approver_pending").length;
  const taslak = raporlar.filter((r) => r.status === "pending" || r.status === "filling").length;

  // ---- 12 ay trendi (dönemden bağımsız)
  const [by, bm] = bugun.split("-").map(Number);
  const aylar = Array.from({ length: 12 }, (_, i) => { const t = new Date(Date.UTC(by, bm - 1 - 11 + i, 1)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() }; });
  const ayAnahtar = (g: string | null) => (g ? g.slice(0, 7) : "");
  const trend = {
    labels: aylar.map((a) => `${AY_K[a.m]} ${a.y}`),
    offers: aylar.map((a) => tk.filter((o) => ayAnahtar(o.g) === `${a.y}-${String(a.m + 1).padStart(2, "0")}`).length),
    work_orders: aylar.map((a) => ie.filter((w) => ayAnahtar(w.g) === `${a.y}-${String(a.m + 1).padStart(2, "0")}`).length),
    reports: aylar.map((a) => raporlar.filter((r) => ayAnahtar(r.cr) === `${a.y}-${String(a.m + 1).padStart(2, "0")}`).length),
  };

  // ---- personel
  const kullanicilar = await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(eq(schema.users.tenantId, tenantId));
  const kMap = new Map(kullanicilar.map((u) => [u.id, u.name]));
  const pIds = new Set<number>([...muD, ...rpD].map((r) => r.assigned).filter((x): x is number => !!x));
  tkD.forEach((o) => o.preparedBy && pIds.add(o.preparedBy));
  const personel = [...pIds].filter((id) => kMap.has(id)).map((id) => {
    const tam = muD.filter((r) => r.assigned === id);
    const karar = tam.filter((r) => r.result !== "pending");
    const uygunsuz = karar.filter((r) => r.result === "unsuitable" || r.result === "conditional").length;
    const tks = tkD.filter((o) => o.preparedBy === id);
    return { id, name: kMap.get(id)!, tamamlanan: tam.length, rapor: rpD.filter((r) => r.assigned === id).length, uygunsuz, uygunsuzOran: karar.length ? Math.round((uygunsuz / karar.length) * 100) : 0, teklif: tks.length, teklifOnay: tks.filter((o) => o.onay).length, tutar: tam.reduce((a, r) => a + r.tutar, 0) };
  }).sort((a, b) => b.tamamlanan - a.tamamlanan || b.rapor - a.rapor || b.tutar - a.tutar || a.name.localeCompare(b.name, "tr"));
  const havuz = { rapor: rpD.filter((r) => !r.assigned).length, tamamlanan: muD.filter((r) => !r.assigned).length };

  // ---- uygunluk + haftalık
  const karar = muD.filter((r) => r.result !== "pending");
  const sonuc = { uygun: karar.filter((r) => r.result === "suitable").length, sartli: karar.filter((r) => r.result === "conditional").length, degil: karar.filter((r) => r.result === "unsuitable").length, karar: karar.length, bekleyen: muD.length - karar.length };
  const hafta = GUN_K.map(() => 0);
  muD.forEach((r) => { const t = new Date(r.ins! + "T00:00:00Z"); hafta[(t.getUTCDay() + 6) % 7]++; });

  // ---- uygunsuzluk yoğunlaşması
  const urunler = await db.select({ id: schema.products.id, name: schema.products.serviceName }).from(schema.products).where(eq(schema.products.tenantId, tenantId));
  const uMap = new Map(urunler.map((p) => [p.id, p.name]));
  const uygunsuzlar = muD.filter((r) => r.result === "unsuitable" || r.result === "conditional");
  const grupla = <T,>(a: T[], k: (x: T) => number | string | null) => { const m = new Map<number | string, T[]>(); a.forEach((x) => { const v = k(x); if (v == null) return; m.set(v, [...(m.get(v) ?? []), x]); }); return m; };
  const yogun = (m: Map<number | string, unknown[]>, ad: (k: number | string) => string) => [...m].map(([k, v]) => ({ ad: ad(k), n: v.length })).sort((a, b) => b.n - a.n).slice(0, 5);
  const uygunsuzUrun = yogun(grupla(uygunsuzlar, (r) => r.productId), (k) => uMap.get(Number(k)) ?? "-");
  const uygunsuzFirma = yogun(grupla(uygunsuzlar, (r) => r.companyId), (k) => firmaMap.get(Number(k))?.name ?? "-");

  // ---- en çok yapılan hizmetler / firmalar
  // Eşit sayıda orijinal sıra: raporlar yeniden eskiye gruplanır, sayıya göre kararlı sıralanır (son raporu daha yeni olan önce)
  const sonId = (v: { id: number }[]) => Math.max(...v.map((r) => r.id));
  const hizmetler = [...grupla(rpD, (r) => r.productId)].map(([k, v]) => ({ ad: uMap.get(Number(k)) ?? "-", n: v.length, tutar: v.reduce((a, r) => a + r.tutar, 0), son: sonId(v) }))
    .sort((a, b) => b.n - a.n || b.son - a.son).slice(0, 10).map((x) => ({ ...x, pay: rpD.length ? Math.round((x.n / rpD.length) * 100) : 0 }));
  const firmaListe = [...grupla(rpD, (r) => r.companyId)].map(([k, v]) => ({ ad: firmaMap.get(Number(k))?.name ?? "-", n: v.length, ie: new Set(v.map((r) => r.woId).filter(Boolean)).size, tutar: v.reduce((a, r) => a + r.tutar, 0) }))
    .sort((a, b) => b.n - a.n || b.tutar - a.tutar).slice(0, 10);
  const firmaMax = Math.max(1, ...firmaListe.map((x) => x.n));

  // ---- sektör / il kırılımı
  const kirilim = (anahtar: (cid: number | null) => string) => {
    const g = grupla(rpD, (r) => anahtar(r.companyId)), go = grupla(rpO, (r) => anahtar(r.companyId));
    return [...g].map(([k, v]) => ({ ad: String(k), n: v.length, ie: new Set(v.map((r) => r.woId).filter(Boolean)).size, firma: new Set(v.map((r) => r.companyId)).size, pay: rpD.length ? Math.round((v.length / rpD.length) * 100) : 0, tutar: v.reduce((a, r) => a + r.tutar, 0), onceki: go.get(k)?.length ?? 0 }))
      .sort((a, b) => b.n - a.n || b.tutar - a.tutar);
  };
  const sMap = new Map(sektorler.map((s) => [s.id, s.name]));
  const sektorYok = "Sektör atanmamış";
  const sektorKirilim = kirilim((cid) => { const s = cid ? firmaMap.get(cid)?.sectorId : null; return (s && sMap.get(s)) || sektorYok; });
  const ilEtiket = (c: string | null | undefined) => { if (!c) return "İl belirtilmemiş"; const i = (CITIES as readonly string[]).indexOf(c); return i >= 0 ? `${String(i + 1).padStart(2, "0")} · ${c}` : c; };
  const ilKirilim = kirilim((cid) => ilEtiket(cid ? firmaMap.get(cid)?.city : null));
  const hicSektorYok = !firmalar.some((c) => c.sectorId);

  // ---- cihaz / araç vadeleri
  const cihazlar = await db.select().from(schema.devices).where(and(eq(schema.devices.tenantId, tenantId), isNull(schema.devices.deletedAt)));
  const cihaz = ([["calibration", "Kalibrasyon"], ["verification", "Ara Doğrulama"], ["maintenance", "Bakım"]] as const).map(([t, l]) => {
    const a = cihazlar.filter((c) => (t === "calibration" ? c.hasCalibration : t === "verification" ? c.hasVerification : c.hasMaintenance))
      .map((c) => (t === "calibration" ? c.nextCalibrationDate : t === "verification" ? c.nextVerificationDate : c.nextMaintenanceDate));
    return { l, donem: a.filter((x) => ic(x)).length, gecikmis: a.filter((x) => !!x && x < bugun).length };
  });
  const araclar = await db.select().from(schema.vehicles).where(and(eq(schema.vehicles.tenantId, tenantId), isNull(schema.vehicles.deletedAt)));
  const arac = ([["inspectionDue", "Muayene"], ["emissionDue", "Egzoz Emisyon"], ["insuranceDue", "Trafik Sigortası"], ["cascoDue", "Kasko"]] as const).map(([k, l]) => {
    const a = araclar.map((v) => v[k]);
    return { l, donem: a.filter((x) => ic(x)).length, gecikmis: a.filter((x) => !!x && x < bugun).length };
  });

  // ---- finansal
  const tkTutar = tkD.reduce((a, o) => a + o.tutar, 0), tkTutarO = tkO.reduce((a, o) => a + o.tutar, 0);
  const onayTutar = onayD.reduce((a, o) => a + o.tutar, 0), onayO = tkO.filter((o) => o.onay), onayTutarO = onayO.reduce((a, o) => a + o.tutar, 0);
  const gerceklesen = muD.reduce((a, r) => a + r.tutar, 0), gerceklesenO = muO.reduce((a, r) => a + r.tutar, 0);

  return {
    d, trend,
    kart: { teklif: [tkD.length, tkO.length], ie: [ieD.length, ieO.length], ieTam, rapor: [rpD.length, rpO.length], muayene: [muD.length, muO.length] },
    huni: huniSay.map((n, i) => ({ n, oran: i > 0 && huniSay[i - 1] > 0 ? Math.round((n / huniSay[i - 1]) * 100) : null, w: Math.round((n / huniMax) * 100) })),
    hiz: { sure: ort(sureler), sureN: sureler.length, kapanis: ort(kapanisGun), kapanisN: kapanan.length, onay: ort(onaySaat), onayN: onaylanan.length, onayBekleyen, taslak },
    personel, havuz, sonuc, hafta, uygunsuzUrun, uygunsuzFirma, hizmetler, firmaListe, firmaMax, rpN: rpD.length,
    sektorKirilim, ilKirilim, hicSektorYok, sektorYok, cihaz, arac,
    fin: { tkTutar, tkTutarO, tkN: tkD.length, onayTutar, onayTutarO, onayN: onayD.length, gerceklesen, gerceklesenO, muN: muD.length, onayOranTutar: tkTutar ? Math.round((onayTutar / tkTutar) * 100) : 0, onayOranAdet: tkD.length ? Math.round((onayD.length / tkD.length) * 100) : 0, ortTeklif: tkD.length ? tkTutar / tkD.length : 0 },
  };
}
export type Analiz = Awaited<ReturnType<typeof analiz>>;

/** Filtre seçenekleri: orijinal /api/analytics/options/{sectors|companies|users|products} → {success, data:[{id,name}]} */
export async function analizSecenek(tenantId: number, tur: string, ara: string, adet: number) {
  const n = Math.min(Math.max(adet || 20, 1), 50);
  const k = ara.trim().toLocaleLowerCase("tr");
  const suz = <T extends { name: string }>(a: T[]) => a.filter((x) => !k || x.name.toLocaleLowerCase("tr").includes(k)).sort((a, b) => a.name.localeCompare(b.name, "tr")).slice(0, n);
  if (tur === "sectors") return suz(await db.select({ id: schema.sectors.id, name: schema.sectors.name }).from(schema.sectors).where(eq(schema.sectors.tenantId, tenantId)));
  if (tur === "companies") return suz(await db.select({ id: schema.companies.id, name: schema.companies.name }).from(schema.companies).where(and(eq(schema.companies.tenantId, tenantId), isNull(schema.companies.deletedAt))));
  if (tur === "users") return suz(await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(and(eq(schema.users.tenantId, tenantId), eq(schema.users.kind, "staff"))));
  if (tur === "products") return suz(await db.select({ id: schema.products.id, name: schema.products.serviceName }).from(schema.products).where(eq(schema.products.tenantId, tenantId)));
  return null;
}
