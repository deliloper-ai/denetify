import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSetting, setSetting } from "@/lib/settings";
import { pdfBrand } from "@/lib/pdf";
import type { Etiket, EtiketVerisi } from "@/lib/hizli-etiket/cizici";

/* Hızlı Etiket verisi: sabit yapı (boyutlar, öğe türleri, varsayılan ve kategori tasarımları — orijinalden),
   kuruluşa özel kayıtlı tasarımlar / renk-yazı ayarları / kütüphane / yüklenen resimler (settings). */

const DIZIN = path.join(process.cwd(), "src/db/veri/hizli-etiket");
type Sablon = Record<string, unknown> & { ogeler?: Record<string, unknown>; ekler?: { id: string; tur: string; gorsel?: string }[] };
type Yapi = {
  sizes: { key: string; grup: string; label: string; hint: string; w: number; h: number; adet: number }[];
  alanlar: Record<string, { w: number; h: number }>; turler: Record<string, string>; adlar: Record<string, string>;
  gruplar: Record<string, string[]>; renkler: string[]; yaziTipleri: Record<string, string>; sekiller: Record<string, string>;
  yerTutucular: Record<string, string>; ekSiniri: number; sinirlar: Record<string, number>;
  kategoriler: Record<string, string>; kategoriAyarlari: Record<string, { metin: string; renk: string }>;
  varsayilanlar: Record<string, Sablon>; kategoriSablonlari: Record<string, Record<string, Sablon>>;
  izgara: Record<string, [number, number, number, number, number]>;
};
let yapiOnbellek: Yapi | null = null;
export const yapi = (): Yapi => (yapiOnbellek ??= JSON.parse(readFileSync(path.join(DIZIN, "yapi.json"), "utf8")));
const galeriOnbellek: Record<string, Record<string, unknown[]>> = {};
export function galeri(stok: boolean) {
  const ad = stok ? "galeri-stok" : "galeri";
  return (galeriOnbellek[ad] ??= JSON.parse(readFileSync(path.join(DIZIN, `${ad}.json`), "utf8")));
}

export const SONUC_KATEGORI: Record<string, string> = { suitable: "uygun", conditional: "minor", unsuitable: "major", pending: "uygun" };
/** Orijinal betikteki sonuç adları */
export const SONUC_YAZI: Record<string, string> = { uygun: "Uygun", minor: "Şartlı uygun", major: "Uygun değil", stok: "" };
export const STOK_KATEGORI = { stok: "Karekod stoğu" };

const K = { sablon: "quick_label.sablonlar", ayar: "quick_label.ayar", kutuphane: "quick_label.kutuphane", gorsel: "quick_label.gorseller" };
export type KutuphaneKaydi = { id: number; ad: string; size: string; kategori: string; sablon: Sablon; tarih: string; user_id: number };
export type Ayar = { renkli: boolean; kategoriler: Record<string, { metin: string; renk: string }> };

export const kayitliSablonlar = (T: number) => getSetting<Record<string, Record<string, Sablon>>>(T, K.sablon, {});
export async function sablonKaydet(T: number, u: number, size: string, kategori: string, s: Sablon | null) {
  const h = await kayitliSablonlar(T);
  h[size] = { ...(h[size] ?? {}) };
  if (s) h[size][kategori] = s; else delete h[size][kategori];
  await setSetting(T, K.sablon, h, u);
}
/** Boyut × kategori: kayıtlı tasarım, yoksa orijinal kategori tasarımı */
export async function sablonlar(T: number, kategoriler: string[]) {
  const y = yapi(), k = await kayitliSablonlar(T), out: Record<string, Record<string, Sablon>> = {};
  for (const s of y.sizes) {
    out[s.key] = {};
    for (const kat of kategoriler) out[s.key][kat] = k[s.key]?.[kat] ?? y.kategoriSablonlari[s.key]?.[kat] ?? y.varsayilanlar[s.key];
  }
  return out;
}
export async function ayarlar(T: number): Promise<Ayar> {
  const a = await getSetting<Partial<Ayar>>(T, K.ayar, {});
  return { renkli: !!a.renkli, kategoriler: { ...yapi().kategoriAyarlari, ...(a.kategoriler ?? {}) } };
}
export const ayarKaydet = (T: number, u: number, a: Ayar) => setSetting(T, K.ayar, a, u);
/** Liste olduğu için getSetting (nesne birleştirir) yerine doğrudan okunur */
export async function kutuphane(T: number): Promise<KutuphaneKaydi[]> {
  const [r] = await db.select({ value: schema.settings.value }).from(schema.settings).where(and(eq(schema.settings.tenantId, T), eq(schema.settings.key, K.kutuphane)));
  return Array.isArray(r?.value) ? (r.value as KutuphaneKaydi[]) : [];
}
export const kutuphaneKaydet = (T: number, u: number, l: KutuphaneKaydi[]) => setSetting(T, K.kutuphane, l, u);
export const gorseller = (T: number) => getSetting<Record<string, { file: number; w: number; h: number; mime: string }>>(T, K.gorsel, {});
export const gorselKaydet = (T: number, u: number, g: Record<string, { file: number; w: number; h: number; mime: string }>) => setSetting(T, K.gorsel, g, u);

const tr = (d: Date | string | null | undefined) => {
  if (!d) return "";
  const s = typeof d === "string" ? d : new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(d);
  return `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}`;
};

/** Etiketlerdeki örnek değerler (orijinal "ornek") */
export function ornek(origin: string): EtiketVerisi {
  const b = tr(new Date()), y = new Date(); y.setFullYear(y.getFullYear() + 1);
  return { firma: "Örnek Firma A.Ş.", hizmet: "Örnek Cihaz Periyodik Kontrolü", rapor_no: "ORN-2026-0001", muayene: b, sonraki: tr(y),
    adres: "Örnek Mahallesi Deneme Sokak No 1 Merkez", qr: `${origin}/r/ORNEK`, personel: "Örnek Personel", onaylayan: "Örnek Onaylayan",
    yetkili: "Örnek Yetkili", telefon: "0000 000 00 00", is_emri: "IE-ORN-0001", seri_no: "SN-000001", konum: "Örnek bölüm", sonuc: "Uygun",
    il_ilce: "Merkez / Örnekşehir", bugun: b, durum: "Kullanıma uygundur", durum_buyuk: "KULLANIMA UYGUNDUR" };
}

export type RaporSatiri = { id: number; number: string; product: string; company: string; kategori: string; degerler: EtiketVerisi };

/** Seçilen raporlar (silinmemiş/iptal edilmemiş, kuruluşa ait) ve etiket değerleri */
export async function raporlar(T: number, ids: number[], origin: string, ayar: Ayar, kendi?: number): Promise<RaporSatiri[]> {
  if (!ids.length) return [];
  const r = schema.reports, c = schema.companies, p = schema.products, w = schema.workOrders, us = schema.users;
  const rows = await db.select({ r, firma: c, urun: p.serviceName, isEmri: w.no, isEmriYetkili: w.contactUserId }).from(r)
    .innerJoin(c, eq(c.id, r.companyId)).innerJoin(p, eq(p.id, r.productId)).innerJoin(w, eq(w.id, r.workOrderId))
    .where(and(eq(r.tenantId, T), inArray(r.id, ids), isNull(r.deletedAt), isNull(r.cancelledAt), kendi ? eq(r.assignedUserId, kendi) : undefined));
  const kisiIdleri = [...new Set(rows.flatMap((x) => [x.r.assignedUserId, x.r.approvedBy, x.isEmriYetkili]).filter((v): v is number => !!v))];
  const kisiler = new Map((kisiIdleri.length ? await db.select({ id: us.id, name: us.name }).from(us).where(inArray(us.id, kisiIdleri)) : []).map((k) => [k.id, k.name]));
  const bugun = tr(new Date());
  const sira = new Map(ids.map((id, i) => [id, i]));
  return rows.sort((a, b) => (sira.get(a.r.id)! - sira.get(b.r.id)!)).map((x) => {
    const kategori = SONUC_KATEGORI[x.r.result] ?? "uygun", durum = ayar.kategoriler[kategori]?.metin ?? "";
    const yer = [x.firma.district, x.firma.city].filter(Boolean).join(" / ");
    return { id: x.r.id, number: x.r.no, product: x.urun, company: x.firma.name, kategori, degerler: {
      firma: x.firma.name, hizmet: x.urun, rapor_no: x.r.no, muayene: tr(x.r.inspectionAt ?? x.r.reportDate), sonraki: tr(x.r.nextInspectionDate),
      adres: x.firma.address ?? "", qr: `${origin}/r/${x.r.publicToken}`, personel: kisiler.get(x.r.assignedUserId ?? 0) ?? "",
      onaylayan: kisiler.get(x.r.approvedBy ?? 0) ?? "", yetkili: kisiler.get(x.isEmriYetkili ?? 0) ?? "", telefon: x.firma.phone ?? "",
      is_emri: x.isEmri, seri_no: x.r.equipmentSerial ?? "", konum: x.r.equipmentLocation ?? "", sonuc: SONUC_YAZI[kategori] ?? "",
      il_ilce: yer, bugun, durum, durum_buyuk: durum.toLocaleUpperCase("tr") } };
  });
}

/** Etiket çizimi için ortak bağlam (logo + resimler) */
export async function cizimBaglami(T: number) {
  const [{ logo }, g] = await Promise.all([pdfBrand(T), gorseller(T)]);
  const onbellek = new Map<string, string>();
  const { readStored } = await import("@/lib/storage");
  const dosyalar = Object.values(g).length ? await db.select().from(schema.files).where(and(eq(schema.files.tenantId, T), inArray(schema.files.id, Object.values(g).map((x) => x.file)))) : [];
  for (const [h, x] of Object.entries(g)) {
    const f = dosyalar.find((d) => d.id === x.file);
    if (f) try { onbellek.set(h, `data:${x.mime};base64,${(await readStored(f.storagePath)).toString("base64")}`); } catch { /* dosya yok */ }
  }
  return { logo, gorsel: (id: string) => onbellek.get(id) ?? "" };
}

export function etiket(size: string, kategori: string, sablon: unknown, degerler: EtiketVerisi, renkli: boolean, b: { logo: string | null; gorsel: (id: string) => string }): Etiket {
  return { size, kategori, sablon, degerler, renkli, logo: b.logo, gorsel: b.gorsel };
}

const GORSEL_SIFIR = "0".repeat(64);
/** Sayfaya gömülen window.__QUICK_LABEL__ (orijinal anahtarlar ve sırayla) */
export async function boot(T: number, rapor: RaporSatiri[], o: { origin: string; tur: string; sablonYetkisi: boolean }) {
  const y = yapi(), a = await ayarlar(T), { logo } = await pdfBrand(T);
  const stok = o.tur === "qr_code", kat = Object.keys(y.kategoriler), U = "/admin/reports/quick-label";
  return {
    reports: rapor.map((r) => ({ id: r.id, number: r.number, product: r.product, company: r.company, kategori: r.kategori })),
    sizes: y.sizes, sablonlar: stok ? await stokSablonlari(T) : await sablonlar(T, kat), kategoriler: stok ? STOK_KATEGORI : y.kategoriler, kategoriAyarlari: a.kategoriler, renkli: a.renkli,
    sablonYetkisi: o.sablonYetkisi, tur: o.tur, ayarUrl: `${U}/ayarlar`, topluUrl: `${U}/onizleme-toplu`, kutuphaneUrl: `${U}/kutuphane`,
    varsayilanlar: y.varsayilanlar, alanlar: y.alanlar, adlar: y.adlar, turler: y.turler, gruplar: y.gruplar, renkler: y.renkler,
    yaziTipleri: y.yaziTipleri, sekiller: y.sekiller, galeriUrl: `${U}/galeri`, yerTutucular: y.yerTutucular, ekSiniri: y.ekSiniri,
    sinirlar: y.sinirlar, gorselYukleUrl: `${U}/gorsel`, gorselUrl: `${U}/gorsel/${GORSEL_SIFIR}`, ornek: ornek(o.origin), logo,
    url: `${U}/pdf`, excelUrl: `${U}/excel`, onizlemeUrl: `${U}/onizleme`, sablonUrl: `${U}/sablon`, sifirlaUrl: `${U}/sablon`,
  };
}

/** Karekod stoğu (tur=qr_code): partideki boş kodlar etiket olur; karekod /scan/{kod} adresine gider. */
export async function stokKodlari(T: number, o: { batchId?: number; ids?: number[] }, origin: string): Promise<RaporSatiri[]> {
  const l = schema.labels, b = schema.labelBatches;
  const kosul = [eq(l.tenantId, T), o.batchId ? eq(l.batchId, o.batchId) : inArray(l.id, o.ids?.length ? o.ids : [0])];
  const rows = await db.select({ id: l.id, code: l.code, parti: b.name, partiId: b.id }).from(l).leftJoin(b, eq(b.id, l.batchId)).where(and(...kosul)).orderBy(l.id);
  const bugun = tr(new Date());
  return rows.map((x) => ({ id: x.id, number: x.code, product: "", company: x.parti ?? `Parti #${x.partiId ?? ""}`, kategori: "stok", degerler: {
    ...Object.fromEntries(Object.keys(yapi().turler).map((k) => [k, ""])), qr: `${origin}/scan/${x.code}`, kod: x.code, parti: x.parti ?? "", bugun,
  } }));
}
/** Stok tasarımı yoksa galerideki ilk stok tasarımı */
export async function stokSablonlari(T: number) {
  const y = yapi(), k = await kayitliSablonlar(T), g = galeri(true) as Record<string, { sablon: Sablon }[]>;
  return Object.fromEntries(y.sizes.map((s) => [s.key, <Record<string, Sablon>>{ stok: k[s.key]?.stok ?? g[s.key]?.[0]?.sablon ?? y.varsayilanlar[s.key] }]));
}
