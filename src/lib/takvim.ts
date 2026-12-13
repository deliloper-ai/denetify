import "server-only";
import { nit } from "@/lib/nitelik";
import { randomBytes } from "node:crypto";
import { and, asc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { localDate } from "@/lib/utils";
import { tatilAraligi } from "@/lib/tatiller";

/* Orijinal /api/takvim* uç noktalarının veri katmanı. Yanıt biçimi orijinalle birebir. */

type U = { id: number; tenantId: number; name: string; can: (k: string) => boolean };
export type RenkEtiketi = { anahtar: string; ad: string; renk: string; degistiren?: string | null; tarih?: string | null };
type Palet = { anahtar: string; ad: string; renk: string }[];

export const VARSAYILAN_PALET: Palet = [
  { anahtar: "acil", ad: "Acil", renk: "#dc2626" },
  { anahtar: "beklemede", ad: "Beklemede", renk: "#ca8a04" },
  { anahtar: "tamamlandi", ad: "Tamamlandı", renk: "#16a34a" },
  { anahtar: "musteri_onayi", ad: "Müşteri onayı bekliyor", renk: "#9333ea" },
  { anahtar: "kontrol", ad: "Kontrol edilecek", renk: "#db2777" },
  { anahtar: "planlandi", ad: "Planlandı", renk: "#2563eb" },
];
const PALET_ANAHTARI = "takvim.renk_paleti";
export const TUR_ADLARI: Record<string, string> = {
  offer_renewal: "Teklif Yenileme", offer_decision: "Karar Bekleyen Teklif", work_order_due: "İş Emri Teslimi",
  next_inspection: "Sonraki Muayene", report_pending: "Yazılacak Rapor",
};
const VARLIKLAR = ["work_order", "event", "report", "offer", "offer_renewal"];

const iki = (n: number) => String(n).padStart(2, "0");
const trTarih = (t: string) => `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}`;
/** Date → İstanbul yerel "Y-m-d H:i:s" */
function ist(d: Date) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(d);
  const g = (k: string) => p.find((x) => x.type === k)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")} ${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}:${g("second")}`;
}
const isoTr = (d: Date) => ist(d).replace(" ", "T") + "+03:00";
const yerelDate = (s: string) => new Date(s.replace(" ", "T") + "+03:00");
const gunFark = (a: string, b: string) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 864e5);
const gunEkle = (t: string, n: number) => new Date(Date.parse(t + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

/* ───────── Palet ───────── */
export async function paletGetir(T: number): Promise<Palet> {
  const [r] = await db.select({ v: schema.settings.value }).from(schema.settings).where(and(eq(schema.settings.tenantId, T), eq(schema.settings.key, PALET_ANAHTARI)));
  return Array.isArray(r?.v) ? (r.v as Palet) : VARSAYILAN_PALET;
}
export async function paletKaydet(u: U, liste: unknown): Promise<{ ok: true; palet: Palet } | { ok: false; status: number; message: string; errors?: Record<string, string[]> }> {
  if (!u.can("calendar.manage")) return { ok: false, status: 403, message: "Bu işlem için yetkiniz yok." };
  if (!Array.isArray(liste) || !liste.length) return { ok: false, status: 422, message: "En az bir durum rengi olmalı.", errors: { etiketler: ["En az bir durum rengi olmalı."] } };
  if (liste.length > 12) return { ok: false, status: 422, message: "En çok 12 durum eklenebilir.", errors: { etiketler: ["En çok 12 durum eklenebilir."] } };
  const out: Palet = [];
  const gorulen = new Set<string>();
  for (const x of liste as Record<string, unknown>[]) {
    const ad = String(x?.ad ?? "").trim().slice(0, 30), renk = String(x?.renk ?? "");
    let anahtar = String(x?.anahtar ?? "").trim().slice(0, 40);
    if (!ad) return { ok: false, status: 422, message: "Her durumun bir adı olmalı.", errors: { etiketler: ["Her durumun bir adı olmalı."] } };
    if (!/^#[0-9a-f]{6}$/i.test(renk)) return { ok: false, status: 422, message: "Geçersiz renk.", errors: { etiketler: ["Geçersiz renk."] } };
    if (!/^[a-z0-9_]+$/.test(anahtar) || gorulen.has(anahtar)) anahtar = "r_" + randomBytes(4).toString("hex");
    gorulen.add(anahtar);
    out.push({ anahtar, ad, renk: renk.toLowerCase() });
  }
  await db.insert(schema.settings).values({ tenantId: u.tenantId, key: PALET_ANAHTARI, value: out, updatedBy: u.id })
    .onConflictDoUpdate({ target: [schema.settings.tenantId, schema.settings.key], set: { value: out, updatedBy: u.id, updatedAt: new Date() } });
  // Silinen anahtarlara ait etiketler kaldırılır (orijinal: kayıtlar etiketsiz görünür)
  const keys = out.map((p) => p.anahtar);
  await db.delete(schema.calendarColorTags).where(and(eq(schema.calendarColorTags.tenantId, u.tenantId), sql`${schema.calendarColorTags.tagKey} <> all(${keys})`));
  return { ok: true, palet: out };
}

async function etiketHaritasi(T: number, palet: Palet) {
  const rows = await db.select({ t: schema.calendarColorTags, ad: schema.users.name }).from(schema.calendarColorTags)
    .leftJoin(schema.users, eq(schema.users.id, schema.calendarColorTags.changedBy)).where(eq(schema.calendarColorTags.tenantId, T));
  const m = new Map<string, RenkEtiketi>();
  for (const { t, ad } of rows) {
    const p = palet.find((x) => x.anahtar === t.tagKey);
    if (p) m.set(`${t.entity}:${t.entityId}`, { ...p, degistiren: ad, tarih: ist(t.changedAt) });
  }
  return (v: string, id: number) => m.get(`${v}:${id}`) ?? null;
}

export async function renkVer(u: U, varlik: string, id: number, anahtar: string | null) {
  if (!VARLIKLAR.includes(varlik) || !Number.isInteger(id)) return { status: 404, json: { success: false, message: "Bu kayda renk veremezsiniz." } };
  const T = u.tenantId;
  const tablo = { work_order: schema.workOrders, report: schema.reports, offer: schema.offers, offer_renewal: schema.offers, event: schema.calendarEvents }[varlik as "event"];
  const [var_] = await db.select({ id: tablo.id }).from(tablo).where(and(eq(tablo.tenantId, T), eq(tablo.id, id)));
  if (!var_) return { status: 404, json: { success: false, message: "Bu kayda renk veremezsiniz." } };
  const ct = schema.calendarColorTags;
  if (anahtar == null) {
    await db.delete(ct).where(and(eq(ct.tenantId, T), eq(ct.entity, varlik), eq(ct.entityId, id)));
    return { status: 200, json: { success: true, data: { renk_etiketi: null } } };
  }
  const palet = await paletGetir(T);
  const p = palet.find((x) => x.anahtar === anahtar);
  if (!p) return { status: 422, json: { success: false, message: "Bu renk kullanılamıyor." } };
  const now = new Date();
  await db.insert(ct).values({ tenantId: T, entity: varlik, entityId: id, tagKey: anahtar, changedBy: u.id, changedAt: now })
    .onConflictDoUpdate({ target: [ct.tenantId, ct.entity, ct.entityId], set: { tagKey: anahtar, changedBy: u.id, changedAt: now } });
  return { status: 200, json: { success: true, data: { renk_etiketi: { ...p, degistiren: u.name, tarih: ist(now) } } } };
}

/* ───────── Resmi tatiller ───────── */
async function tatiller(T: number, bas: string, bit: string) {
  const out = tatilAraligi(bas, bit);
  const h = schema.holidays;
  for (const r of await db.select().from(h).where(and(eq(h.tenantId, T), gte(h.date, bas), lte(h.date, bit))))
    if (!out.some((x) => x.tarih === r.date)) out.push({ tarih: r.date, ad: r.name ?? "Tatil", yarim: r.halfDay, kesin: true });
  return out.sort((a, b) => a.tarih.localeCompare(b.tarih));
}

/* ───────── Hatırlatmalar (raporlar, iş emirleri, teklifler) ───────── */
type Hat = { tur: string; id: number; baslik: string; detay: string; tarih: string; kalan_gun: number; gecikmis: boolean; url: string; eylemler: string[]; renk_etiketi: RenkEtiketi | null };

export async function hatirlatmalar(u: U, bas: string | null, bit: string | null, etiket: (v: string, id: number) => RenkEtiketi | null, kisi: number | null) {
  const T = u.tenantId, bugun = localDate(), out: Hat[] = [];
  const hepsi = kisi == null && (u.can("reports.view") || u.can("work_orders.view"));
  const uid = kisi ?? u.id;
  const mk = (tur: string, id: number, baslik: string, detay: string, tarih: string, url: string, varlik: string, acik = true): Hat => {
    const k = gunFark(tarih, bugun);
    return { tur, id, baslik, detay, tarih, kalan_gun: k, gecikmis: acik && k < 0, url, eylemler: [], renk_etiketi: etiket(varlik, id) };
  };
  const ara = (col: unknown) => [bas ? sql`${col} >= ${bas}` : undefined, bit ? sql`${col} <= ${bit}` : undefined];

  // Yazılacak rapor: sonucu girilmemiş, tamamlanmamış raporlar — iş emri bitiş tarihinde
  const r = schema.reports, w = schema.workOrders;
  const woBit = sql<string>`to_char(${w.endAt} at time zone 'Europe/Istanbul','YYYY-MM-DD')`;
  const rp = await db.select({ id: r.id, no: r.no, firma: schema.companies.name, urun: schema.products.serviceName, bit: woBit }).from(r)
    .innerJoin(w, eq(w.id, r.workOrderId)).innerJoin(schema.companies, eq(schema.companies.id, r.companyId)).innerJoin(schema.products, eq(schema.products.id, r.productId))
    .where(and(eq(r.tenantId, T), isNull(r.deletedAt), isNull(r.cancelledAt), inArray(r.status, ["pending", "filling", "rejected"]),
      hepsi ? undefined : or(eq(r.assignedUserId, uid), sql`exists (select 1 from work_order_staff s where s.work_order_id = ${nit(r.workOrderId)} and s.user_id = ${uid})`),
      ...ara(woBit)))
    .orderBy(asc(woBit), asc(r.id)).limit(200);
  for (const x of rp) out.push(mk("report_pending", x.id, `${x.no} — ${x.firma}`, `${x.urun} · iş emri bitişi: ${trTarih(x.bit)} · rapor sonucu henüz girilmedi`, x.bit, `/admin/reports/${x.id}`, "report"));

  // İş emri teslimi: kapatılmamış iş emirleri
  const wo = await db.select({ id: w.id, no: w.no, firma: schema.companies.name, endAt: w.endAt, bit: woBit }).from(w).innerJoin(schema.companies, eq(schema.companies.id, w.companyId))
    .where(and(eq(w.tenantId, T), isNull(w.deletedAt), isNull(w.completedAt), inArray(w.status, ["not_started", "partial"]),
      hepsi ? undefined : sql`exists (select 1 from work_order_staff s where s.work_order_id = ${nit(w.id)} and s.user_id = ${uid})`, ...ara(woBit)))
    .orderBy(asc(woBit), asc(w.id)).limit(200);
  for (const x of wo) out.push(mk("work_order_due", x.id, `${x.no} — ${x.firma}`, `Planlanan bitiş: ${trTarih(x.bit)} ${ist(x.endAt).slice(11, 16)} · henüz kapatılmadı`, x.bit, `/admin/work-orders/${x.id}`, "work_order"));

  // Sonraki muayene: tamamlanmış raporların sonraki muayene tarihi
  const nx = await db.select({ id: r.id, no: r.no, firma: schema.companies.name, urun: schema.products.serviceName, t: r.nextInspectionDate }).from(r)
    .innerJoin(schema.companies, eq(schema.companies.id, r.companyId)).innerJoin(schema.products, eq(schema.products.id, r.productId))
    .where(and(eq(r.tenantId, T), isNull(r.deletedAt), eq(r.status, "completed"), sql`${r.nextInspectionDate} is not null`,
      hepsi ? undefined : eq(r.assignedUserId, uid), ...ara(r.nextInspectionDate), bas ? undefined : sql`${r.nextInspectionDate} >= ${bugun}`))
    .orderBy(asc(r.nextInspectionDate)).limit(200);
  for (const x of nx) out.push(mk("next_inspection", x.id, `${x.no} — ${x.firma}`, `${x.urun} · sonraki muayene tarihi`, x.t!, `/admin/reports/${x.id}`, "report", false));

  // Karar bekleyen teklif: gönderilmiş ve yanıt gelmemiş teklifler (geçerlilik tarihinde)
  const o = schema.offers;
  if (u.can("offers.view") || u.can("offers.view_own")) {
    const of = await db.select({ id: o.id, no: o.no, firma: schema.companies.name, t: o.validUntil }).from(o).innerJoin(schema.companies, eq(schema.companies.id, o.companyId))
      .where(and(eq(o.tenantId, T), isNull(o.deletedAt), eq(o.status, "sent"), u.can("offers.view") ? undefined : eq(o.preparedBy, u.id), ...ara(o.validUntil)))
      .orderBy(asc(o.validUntil)).limit(200);
    for (const x of of) out.push(mk("offer_decision", x.id, `${x.no} — ${x.firma}`, `Geçerlilik bitişi: ${trTarih(x.t)} · müşteri kararı bekleniyor`, x.t, `/admin/offers/${x.id}`, "offer"));
  }
  return out;
}

/* ───────── Etkinlikler ───────── */
const GOR = { me: "private", all: "staff" } as Record<string, string>;
const GOR_DB = { private: "me", staff: "all" } as Record<string, string>;
const TEK = { daily: "gun", weekly: "hafta", monthly: "ay", yearly: "yil" } as Record<string, string>;
const TEK_DB = { gun: "daily", hafta: "weekly", ay: "monthly", yil: "yearly" } as Record<string, string>;
const KAN = { app: "uygulama", email: "eposta", telegram: "telegram" } as Record<string, string>;
const KAN_DB = { uygulama: "app", eposta: "email", telegram: "telegram" } as Record<string, string>;

function tekrarlar(bas: string, rec: string | null, n: number, until: string | null, aBas: string, aBit: string) {
  const t0 = bas.slice(0, 10);
  if (!rec) return [t0];
  const out: string[] = [];
  for (let i = 0; i < 1000; i++) {
    let t: string;
    if (rec === "daily") t = gunEkle(t0, i * n);
    else if (rec === "weekly") t = gunEkle(t0, i * n * 7);
    else {
      const [y, m, d] = t0.split("-").map(Number);
      const mm = rec === "monthly" ? m - 1 + i * n : m - 1, yy = rec === "yearly" ? y + i * n : y;
      const dt = new Date(Date.UTC(yy, mm, 1));
      const son = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
      t = `${dt.getUTCFullYear()}-${iki(dt.getUTCMonth() + 1)}-${iki(Math.min(d, son))}`;
    }
    if (until && t > until) break;
    if (t > aBit) break;
    if (t >= gunEkle(aBas, -31)) out.push(t);
  }
  return out;
}

async function etkinlikler(u: U, bas: string, bit: string, etiket: (v: string, id: number) => RenkEtiketi | null, kisi: number | null, ekip: boolean) {
  const T = u.tenantId, e = schema.calendarEvents;
  const hedef = kisi ?? u.id;
  const gorur = ekip ? sql`(${e.visibility} = 'all' or ${e.createdBy} = ${u.id})`
    : kisi != null ? sql`(${e.createdBy} = ${hedef} and (${e.visibility} = 'all' or ${e.createdBy} = ${u.id}))`
    : sql`(${e.createdBy} = ${u.id} or exists (select 1 from calendar_event_participants p where p.event_id = ${nit(e.id)} and p.user_id = ${u.id}) or ${e.visibility} = 'all')`;
  const rows = await db.select({ e, sahip: schema.users.name }).from(e).leftJoin(schema.users, eq(schema.users.id, e.createdBy))
    .where(and(eq(e.tenantId, T), gorur, sql`(${e.recurrence} is not null or ${e.startAt} <= ${bit + "T23:59:59+03:00"})`)).orderBy(asc(e.startAt));
  const ids = rows.map((x) => x.e.id);
  const kat = ids.length ? await db.select({ eid: schema.calendarEventParticipants.eventId, id: schema.users.id, ad: schema.users.name }).from(schema.calendarEventParticipants)
    .innerJoin(schema.users, eq(schema.users.id, schema.calendarEventParticipants.userId)).where(inArray(schema.calendarEventParticipants.eventId, ids)) : [];
  const out: Record<string, unknown>[] = [];
  for (const { e: x, sahip } of rows) {
    const b = ist(x.startAt), s = x.endAt ? ist(x.endAt) : null;
    const sure = s ? yerelDate(s).getTime() - yerelDate(b).getTime() : 0;
    for (const t of tekrarlar(b, x.recurrence, x.recurrenceInterval, x.recurrenceUntil, bas, bit)) {
      const ob = t + " " + b.slice(11), os = s ? ist(new Date(yerelDate(ob).getTime() + sure)) : null;
      if ((os ?? ob).slice(0, 10) < bas || ob.slice(0, 10) > bit) continue;
      out.push({
        id: x.id, baslik: x.title, not: x.note, bas: ob.replace(" ", "T"), bit: os ? os.replace(" ", "T") : null, tum_gun: x.allDay,
        gorunurluk: GOR[x.visibility] ?? "private", renk: x.color, hatirlatma: x.reminderMinutes,
        hatirlatma_kanallari: (x.reminderChannels ?? ["app"]).map((k) => KAN[k] ?? k),
        tekrar: x.recurrence ? TEK[x.recurrence] : "yok", tekrar_aralik: x.recurrenceInterval, tekrar_bitis: x.recurrenceUntil,
        seri: !!x.recurrence, ornek_tarih: x.recurrence ? t : null,
        katilimcilar: kat.filter((k) => k.eid === x.id).map((k) => ({ id: k.id, ad: k.ad })),
        benim: x.createdBy === u.id, sahip: sahip ?? "", renk_etiketi: etiket("event", x.id),
      });
    }
  }
  return out;
}

/* ───────── Ana veri ───────── */
export async function takvimVeri(u: U, bas: string, bit: string, kisiQ: string | null, ekipQ: boolean) {
  const T = u.tenantId, yonetim = u.can("calendar.manage");
  const kisi = yonetim && kisiQ && /^\d+$/.test(kisiQ) ? Number(kisiQ) : null;
  const ekip = yonetim && ekipQ;
  const palet = await paletGetir(T);
  const etiket = await etiketHaritasi(T, palet);
  const w = schema.workOrders;
  const kimin = ekip ? undefined : sql`exists (select 1 from work_order_staff s where s.work_order_id = ${nit(w.id)} and s.user_id = ${kisi ?? u.id})`;
  const wos = await db.select({ w, firma: schema.companies.name }).from(w).innerJoin(schema.companies, eq(schema.companies.id, w.companyId))
    .where(and(eq(w.tenantId, T), isNull(w.deletedAt), sql`${w.status} <> 'cancelled'`, kimin,
      sql`${w.startAt} <= ${bit + "T23:59:59+03:00"}`, sql`${w.endAt} >= ${bas + "T00:00:00+03:00"}`)).orderBy(asc(w.startAt)).limit(300);
  const atan = wos.length ? await db.select({ wid: schema.workOrderStaff.workOrderId, id: schema.users.id, ad: schema.users.name }).from(schema.workOrderStaff)
    .innerJoin(schema.users, eq(schema.users.id, schema.workOrderStaff.userId)).where(inArray(schema.workOrderStaff.workOrderId, wos.map((x) => x.w.id))) : [];
  const tasir = u.can("work_orders.update");
  const isEmirleri = wos.map(({ w: x, firma }) => ({
    id: x.id, no: x.no, firma, bas: isoTr(x.startAt), bit: isoTr(x.endAt), url: `/admin/work-orders/${x.id}`,
    atananlar: atan.filter((a) => a.wid === x.id).map((a) => ({ id: a.id, ad: a.ad })), eylemler: tasir ? ["tasi"] : [], renk_etiketi: etiket("work_order", x.id),
  }));
  // İzinler (onaylı)
  const l = schema.leaveRequests;
  const izr = await db.select({ l, ad: schema.users.name }).from(l).innerJoin(schema.users, eq(schema.users.id, l.userId))
    .where(and(eq(l.tenantId, T), eq(l.status, "approved"), lte(l.startDate, bit), gte(l.endDate, bas), kisi != null ? eq(l.userId, kisi) : undefined));
  const izinler = izr.map(({ l: x, ad }) => ({ id: x.id, kullanici: ad, bas: x.startDate, bit: x.endDate, yarim: x.startPart !== "full" || x.endPart !== "full", benim: x.userId === u.id }));
  const isIzin = (uid: number, t: string) => izr.some(({ l: x }) => x.userId === uid && x.startDate <= t && x.endDate >= t);
  const cakismalar: { tarih: string; kullanici: string; is_emri_no: string }[] = [];
  for (const iw of isEmirleri) for (const a of iw.atananlar) {
    for (let t = iw.bas.slice(0, 10); t <= iw.bit.slice(0, 10); t = gunEkle(t, 1)) if (isIzin(a.id, t)) cakismalar.push({ tarih: t, kullanici: a.ad, is_emri_no: iw.no });
  }
  return {
    tatiller: await tatiller(T, bas, bit), izinler, isEmirleri,
    etkinlikler: await etkinlikler(u, bas, bit, etiket, kisi, ekip),
    hatirlatmalar: await hatirlatmalar(u, bas, bit, etiket, kisi), hatirlatmaKesilen: [],
    renkEtiketleri: palet, cakismalar,
    yetkiler: { yonetim, isEmriTasima: tasir, abonelik: true, telegram: false },
    cihazArac: [], cihazAracKesilen: [],
  };
}

export async function yaklasanlar(u: U) {
  const etiket = await etiketHaritasi(u.tenantId, await paletGetir(u.tenantId));
  const bugun = localDate();
  const l = (await hatirlatmalar(u, null, gunEkle(bugun, 30), etiket, null)).filter((x) => x.gecikmis || x.kalan_gun >= 0);
  l.sort((a, b) => a.tarih.localeCompare(b.tarih));
  return { ogeler: l.slice(0, 50), turler: TUR_ADLARI };
}

export async function personel(T: number) {
  const r = await db.select({ id: schema.users.id, ad: schema.users.name }).from(schema.users)
    .where(and(eq(schema.users.tenantId, T), eq(schema.users.kind, "staff"), eq(schema.users.isActive, true), isNull(schema.users.deletedAt))).orderBy(asc(schema.users.name));
  return r;
}

/* ───────── Etkinlik kaydet / sil ───────── */
type Govde = Record<string, unknown>;
export async function etkinlikKaydet(u: U, id: number | null, g: Govde) {
  const T = u.tenantId, e = schema.calendarEvents;
  const errors: Record<string, string[]> = {};
  const title = String(g.title ?? "").trim();
  if (!title) errors.title = ["Başlık girin."]; else if (title.length > 150) errors.title = ["Başlık en fazla 150 karakter olabilir."];
  const re = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/;
  const sa = String(g.starts_at ?? ""), ea = g.ends_at == null ? null : String(g.ends_at);
  if (!re.test(sa)) errors.starts_at = ["Başlangıç tarihini girin."];
  if (ea && !re.test(ea)) errors.ends_at = ["Geçerli bir bitiş girin."];
  const vis = GOR_DB[String(g.visibility)] ?? null; if (!vis) errors.visibility = ["Geçersiz görünürlük."];
  const color = ["blue", "green", "purple", "orange", "gray"].includes(String(g.color)) ? String(g.color) : null; if (!color) errors.color = ["Geçersiz renk."];
  const tekrar = String(g.tekrar ?? "yok");
  const note = g.note == null ? null : String(g.note).slice(0, 2000);
  if (Object.keys(errors).length) return { status: 422, json: { success: false, message: "Girilen bilgiler geçerli değil.", errors } };
  let bas = yerelDate(sa.length === 16 ? sa + ":00" : sa), bit = ea ? yerelDate(ea.length === 16 ? ea + ":00" : ea) : null;
  if (bit && bit < bas) return { status: 422, json: { success: false, message: "Girilen bilgiler geçerli değil.", errors: { ends_at: ["Bitiş, başlangıçtan önce olamaz."] } } };
  if (bit && (bit.getTime() - bas.getTime()) / 864e5 > 31) return { status: 422, json: { success: false, message: "Girilen bilgiler geçerli değil.", errors: { ends_at: ["Bir etkinlik en fazla 31 gün sürebilir."] } } };
  const until = tekrar !== "yok" && g.tekrar_bitis ? String(g.tekrar_bitis).slice(0, 10) : null;
  if (until && until < sa.slice(0, 10)) return { status: 422, json: { success: false, message: "Girilen bilgiler geçerli değil.", errors: { tekrar_bitis: ["Tekrar bitişi, başlangıç tarihinden önce olamaz."] } } };
  let mevcut: typeof e.$inferSelect | undefined;
  if (id) {
    [mevcut] = await db.select().from(e).where(and(eq(e.tenantId, T), eq(e.id, id)));
    if (!mevcut) return { status: 404, json: { success: false, message: "Etkinlik bulunamadı." } };
    if (mevcut.createdBy !== u.id) return { status: 403, json: { success: false, message: "Bu etkinliği yalnız sahibi değiştirebilir." } };
    // Serinin bir tekrarı taşındıysa: seri aynı kadar kayar
    if (mevcut.recurrence && g.ornek_tarih) {
      const ornekBas = yerelDate(String(g.ornek_tarih).slice(0, 10) + " " + ist(mevcut.startAt).slice(11));
      const kayma = bas.getTime() - ornekBas.getTime();
      bas = new Date(mevcut.startAt.getTime() + kayma);
      bit = mevcut.endAt ? new Date(mevcut.endAt.getTime() + kayma) : null;
    }
  }
  const kanallar = (Array.isArray(g.hatirlatma_kanallari) ? g.hatirlatma_kanallari : ["uygulama"]).map((k) => KAN_DB[String(k)]).filter(Boolean) as string[];
  const vals = {
    title, note, allDay: !!g.all_day, startAt: bas, endAt: bit, visibility: vis!, color: color!,
    reminderMinutes: g.remind_minutes == null || g.remind_minutes === "" ? null : Number(g.remind_minutes),
    reminderChannels: kanallar.length ? kanallar : ["app"], recurrence: TEK_DB[tekrar] ?? null,
    recurrenceInterval: tekrar === "yok" ? 1 : Math.max(1, Math.min(12, Number(g.tekrar_aralik) || 1)), recurrenceUntil: until,
  };
  let eid = id;
  if (id) await db.update(e).set({ ...vals, updatedAt: new Date() }).where(eq(e.id, id));
  else [{ id: eid }] = await db.insert(e).values({ ...vals, tenantId: T, createdBy: u.id }).returning({ id: e.id });
  const kat = [...new Set((Array.isArray(g.katilimcilar) ? g.katilimcilar : []).map(Number).filter((n) => n > 0))].slice(0, 50);
  await db.delete(schema.calendarEventParticipants).where(eq(schema.calendarEventParticipants.eventId, eid!));
  if (kat.length) {
    const gecerli = await db.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.tenantId, T), inArray(schema.users.id, kat)));
    if (gecerli.length) await db.insert(schema.calendarEventParticipants).values(gecerli.map((x) => ({ eventId: eid!, userId: x.id })));
  }
  return { status: id ? 200 : 201, json: { success: true, message: id ? "Etkinlik güncellendi." : "Etkinlik eklendi.", data: { id: eid } } };
}

export async function etkinlikSil(u: U, id: number) {
  const e = schema.calendarEvents;
  const [m] = await db.select().from(e).where(and(eq(e.tenantId, u.tenantId), eq(e.id, id)));
  if (!m) return { status: 404, json: { success: false, message: "Etkinlik bulunamadı." } };
  if (m.createdBy !== u.id) return { status: 403, json: { success: false, message: "Bu etkinliği yalnız sahibi silebilir." } };
  await db.delete(e).where(eq(e.id, id));
  await db.delete(schema.calendarColorTags).where(and(eq(schema.calendarColorTags.tenantId, u.tenantId), eq(schema.calendarColorTags.entity, "event"), eq(schema.calendarColorTags.entityId, id)));
  return { status: 200, json: { success: true, message: "Etkinlik silindi." } };
}

export async function isEmriTarih(u: U, id: number, g: Govde) {
  if (!u.can("work_orders.update")) return { status: 403, json: { success: false, message: "Bu iş emrinin tarihini değiştirme izniniz yok." } };
  const w = schema.workOrders;
  const sd = String(g.start_date ?? ""), ed = g.end_date ? String(g.end_date) : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sd) || (ed && !/^\d{4}-\d{2}-\d{2}$/.test(ed))) return { status: 422, json: { success: false, message: "Geçerli bir tarih girin.", errors: { start_date: ["Geçerli bir tarih girin."] } } };
  const [m] = await db.select().from(w).where(and(eq(w.tenantId, u.tenantId), eq(w.id, id), isNull(w.deletedAt)));
  if (!m) return { status: 404, json: { success: false, message: "İş emri bulunamadı." } };
  const s = yerelDate(sd + " " + ist(m.startAt).slice(11)), en = yerelDate((ed ?? gunEkle(sd, gunFark(ist(m.endAt).slice(0, 10), ist(m.startAt).slice(0, 10)))) + " " + ist(m.endAt).slice(11));
  await db.update(w).set({ startAt: s, endAt: en, updatedAt: new Date() }).where(eq(w.id, id));
  return { status: 200, json: { success: true, message: "İş emri tarihi güncellendi." } };
}

/* ───────── Telefon takvimi aboneliği ───────── */
export async function abonelikDurum(u: U) {
  const [f] = await db.select().from(schema.calendarFeeds).where(and(eq(schema.calendarFeeds.tenantId, u.tenantId), eq(schema.calendarFeeds.userId, u.id)));
  return { var: !!f, olusturma: f ? ist(f.createdAt) : null };
}
export async function abonelikOlustur(u: U, origin: string) {
  const token = randomBytes(24).toString("hex");
  await db.delete(schema.calendarFeeds).where(and(eq(schema.calendarFeeds.tenantId, u.tenantId), eq(schema.calendarFeeds.userId, u.id)));
  await db.insert(schema.calendarFeeds).values({ tenantId: u.tenantId, userId: u.id, token });
  return { url: `${origin}/api/takvim/ical/${token}.ics` };
}
export async function abonelikIptal(u: U) {
  await db.delete(schema.calendarFeeds).where(and(eq(schema.calendarFeeds.tenantId, u.tenantId), eq(schema.calendarFeeds.userId, u.id)));
}

/** iCal akışı: etkinlikler + atanan iş emirleri (önümüzdeki/son 90 gün) */
export async function icalAkis(token: string) {
  const [f] = await db.select().from(schema.calendarFeeds).where(eq(schema.calendarFeeds.token, token));
  if (!f) return null;
  const [usr] = await db.select().from(schema.users).where(eq(schema.users.id, f.userId));
  if (!usr || !usr.isActive) return null;
  const u: U = { id: usr.id, tenantId: usr.tenantId, name: usr.name, can: () => false };
  const bugun = localDate();
  const v = await takvimVeri(u, gunEkle(bugun, -90), gunEkle(bugun, 180), null, false);
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const dt = (s: string) => yerelDate(s.slice(0, 19).replace("T", " ")).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Denetify//Takvim//TR", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Denetify"];
  for (const e of v.etkinlikler as { id: number; baslik: string; not: string | null; bas: string; bit: string | null; tum_gun: boolean; ornek_tarih: string | null }[]) {
    L.push("BEGIN:VEVENT", `UID:etkinlik-${e.id}-${e.ornek_tarih ?? ""}@duzlem`);
    if (e.tum_gun) L.push(`DTSTART;VALUE=DATE:${e.bas.slice(0, 10).replace(/-/g, "")}`); else L.push(`DTSTART:${dt(e.bas)}`, `DTEND:${dt(e.bit ?? e.bas)}`);
    L.push(`SUMMARY:${esc(e.baslik)}`); if (e.not) L.push(`DESCRIPTION:${esc(e.not)}`); L.push("END:VEVENT");
  }
  for (const w of v.isEmirleri) L.push("BEGIN:VEVENT", `UID:is-emri-${w.id}@duzlem`, `DTSTART:${dt(w.bas)}`, `DTEND:${dt(w.bit)}`, `SUMMARY:${esc(w.no + " · " + w.firma)}`, "END:VEVENT");
  L.push("END:VCALENDAR");
  return L.join("\r\n");
}
