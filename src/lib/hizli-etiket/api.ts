import "server-only";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import ExcelJS from "exceljs";
import { db, schema } from "@/db";
import { htmlToPdf, htmlToPng } from "@/lib/pdf";
import { readStored, storeBuffer } from "@/lib/storage";
import { baskiBelgesi, etiketBelgesi, etiketSvg } from "@/lib/hizli-etiket/cizici";
import * as V from "@/lib/hizli-etiket/veri";

/* /admin/reports/quick-label/* uçları — istek/yanıt biçimleri orijinal betiğin beklediği gibi. */

type U = { id: number; tenantId: number; can: (k: string) => boolean };
const J = (json: unknown, status = 200) => Response.json(json, { status });
const HATA = (status: number, message: string) => J({ success: false, message }, status);
const SABLON_SINIRI = 256 * 1024;
const RAPOR_SINIRI = 200;

const damga = () => {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(new Date());
  const g = (k: string) => p.find((x) => x.type === k)?.value ?? "00";
  return `${g("year")}${g("month")}${g("day")}-${g("hour") === "24" ? "00" : g("hour")}${g("minute")}${g("second")}`;
};
const trZaman = (d: Date) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d).replace(",", "");

function boyutGecerli(size: unknown): size is string { return typeof size === "string" && !!V.yapi().alanlar[size]; }
function kategoriGecerli(k: unknown, stok = false): k is string { return typeof k === "string" && (k in V.yapi().kategoriler || (stok && k === "stok")); }
/** Tasarım nesnesi denetimi (biçim + boyut sınırı + ek öğe sınırı) */
function sablonGecerli(s: unknown): s is Record<string, unknown> {
  if (!s || typeof s !== "object" || Array.isArray(s)) return false;
  const o = s as { ogeler?: unknown; ekler?: unknown };
  if (!o.ogeler || typeof o.ogeler !== "object") return false;
  if (o.ekler !== undefined && (!Array.isArray(o.ekler) || o.ekler.length > V.yapi().ekSiniri)) return false;
  return JSON.stringify(s).length <= SABLON_SINIRI;
}
const svgUri = (svg: string) => "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
const origin = (req: Request) => new URL(req.url).origin;

async function onizlemeDegerleri(u: U, kategori: string, reportId: unknown, o: string) {
  const ayar = await V.ayarlar(u.tenantId);
  const id = Number(reportId);
  if (Number.isInteger(id) && id > 0) {
    const [r] = await V.raporlar(u.tenantId, [id], o, ayar, u.can("reports.view") ? undefined : u.id);
    if (r) return { degerler: { ...r.degerler, sonuc: V.SONUC_YAZI[kategori] ?? "", durum: ayar.kategoriler[kategori]?.metin ?? "", durum_buyuk: (ayar.kategoriler[kategori]?.metin ?? "").toLocaleUpperCase("tr") }, ayar };
  }
  const m = ayar.kategoriler[kategori]?.metin ?? "";
  return { degerler: { ...V.ornek(o), sonuc: V.SONUC_YAZI[kategori] ?? "", durum: m, durum_buyuk: m.toLocaleUpperCase("tr") }, ayar };
}

/** POST onizleme → tek etiket resmi */
export async function onizleme(u: U, req: Request) {
  const b = await req.json().catch(() => ({}));
  if (!boyutGecerli(b.size) || !kategoriGecerli(b.kategori, true) || !sablonGecerli(b.sablon)) return HATA(422, "Seçimlerinizi kontrol edin.");
  const o = origin(req), { degerler, ayar } = await onizlemeDegerleri(u, b.kategori, b.report_id, o);
  const bg = await V.cizimBaglami(u.tenantId);
  const boot = await V.boot(u.tenantId, [], { origin: o, tur: "reports", sablonYetkisi: false });
  const { w, h, belge } = etiketBelgesi(boot, V.etiket(b.size, b.kategori, b.sablon, degerler, ayar.renkli, bg));
  const png = await htmlToPng(belge, w * 10, h * 10);
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
}

/** POST onizleme-toplu → { resimler: [dataURI] } (galeri/kütüphane küçük resimleri, en çok 12) */
export async function onizlemeToplu(u: U, req: Request) {
  const b = await req.json().catch(() => ({}));
  if (!boyutGecerli(b.size) || !Array.isArray(b.ogeler) || b.ogeler.length > 12) return HATA(422, "Seçimlerinizi kontrol edin.");
  const o = origin(req), ayar = await V.ayarlar(u.tenantId), bg = await V.cizimBaglami(u.tenantId);
  const boot = await V.boot(u.tenantId, [], { origin: o, tur: "reports", sablonYetkisi: false });
  const resimler = (b.ogeler as { kategori?: unknown; sablon?: unknown }[]).map((x) => {
    if (!kategoriGecerli(x?.kategori, true) || !sablonGecerli(x?.sablon)) return null;
    const m = ayar.kategoriler[x.kategori]?.metin ?? "";
    const d = { ...V.ornek(o), sonuc: V.SONUC_YAZI[x.kategori] ?? "", durum: m, durum_buyuk: m.toLocaleUpperCase("tr") };
    return svgUri(etiketSvg(boot, V.etiket(b.size, x.kategori, x.sablon, d, ayar.renkli, bg)).svg);
  });
  return J({ resimler });
}

async function secimler(u: U, req: Request) {
  const b = await req.json().catch(() => ({}));
  const ids = Array.isArray(b.ids) ? [...new Set((b.ids as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n > 0))] : [];
  if (!ids.length || ids.length > RAPOR_SINIRI || !boyutGecerli(b.size)) return { hata: HATA(422, "Seçimlerinizi kontrol edin.") };
  const o = origin(req), ayar = await V.ayarlar(u.tenantId);
  const rapor = b.tur === "qr_code" ? await V.stokKodlari(u.tenantId, { ids }, o) : await V.raporlar(u.tenantId, ids, o, ayar, u.can("reports.view") ? undefined : u.id);
  if (rapor.length !== ids.length) return { hata: HATA(404, "Seçilen raporlardan bazıları bulunamadı ya da görüntüleme yetkiniz yok.") };
  return { b, o, ayar, rapor };
}

/** POST pdf → etiket PDF'i (X-Etiket-Sayfa / X-Etiket-Adet başlıkları) */
export async function pdf(u: U, req: Request) {
  const s = await secimler(u, req);
  if (s.hata) return s.hata;
  const { b, o, ayar, rapor } = s;
  const kat = Object.keys(V.yapi().kategoriler), kayitli = b.tur === "qr_code" ? await V.stokSablonlari(u.tenantId) : await V.sablonlar(u.tenantId, kat), bg = await V.cizimBaglami(u.tenantId);
  const gelen = (b.sablonlar && typeof b.sablonlar === "object" ? b.sablonlar : {}) as Record<string, unknown>;
  const boot = await V.boot(u.tenantId, [], { origin: o, tur: "reports", sablonYetkisi: false });
  const etiketler = rapor.map((r) => V.etiket(b.size, r.kategori, sablonGecerli(gelen[r.kategori]) ? gelen[r.kategori] : kayitli[b.size][r.kategori], r.degerler, ayar.renkli, bg));
  const { belge, sayfa } = baskiBelgesi(boot, etiketler, V.yapi().izgara[b.size] ?? null);
  const buf = await htmlToPdf(belge);
  return new Response(new Uint8Array(buf), { headers: {
    "Content-Type": "application/pdf", "Content-Disposition": `${b.download ? "attachment" : "inline"}; filename="hizli-etiket-${damga()}.pdf"`,
    "X-Etiket-Sayfa": String(sayfa), "X-Etiket-Adet": String(etiketler.length), "Cache-Control": "no-store",
  } });
}

/** POST excel → etiket yazıcısı programları için veri tablosu */
export async function excel(u: U, req: Request) {
  const s = await secimler(u, req);
  if (s.hata) return s.hata;
  const { b, rapor } = s;
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Etiketler");
  if (b.header !== false) ws.addRow(["rapor_no", "hizmet", "muayene_tarihi", "sonraki_muayene", "qr_url"]);
  for (const r of rapor) ws.addRow([r.degerler.rapor_no, r.degerler.hizmet, r.degerler.muayene, r.degerler.sonraki, r.degerler.qr]);
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return new Response(new Uint8Array(buf), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename=hizli-etiket-${damga()}.xlsx`, "Cache-Control": "no-store",
  } });
}

/** POST/DELETE sablon → kayıtlı tasarım */
export async function sablon(u: U, req: Request) {
  if (!u.can("reports.label_template")) return HATA(403, "Bu işlem için yetkiniz yok.");
  const b = await req.json().catch(() => ({}));
  if (!boyutGecerli(b.size) || !kategoriGecerli(b.kategori, true)) return HATA(422, "Seçimlerinizi kontrol edin.");
  if (req.method === "DELETE") {
    await V.sablonKaydet(u.tenantId, u.id, b.size, b.kategori, null);
    const y = V.yapi();
    return J({ success: true, sablon: y.kategoriSablonlari[b.size]?.[b.kategori] ?? y.varsayilanlar[b.size] });
  }
  if (!sablonGecerli(b.sablon)) return HATA(422, "Seçimlerinizi kontrol edin.");
  await V.sablonKaydet(u.tenantId, u.id, b.size, b.kategori, b.sablon);
  return J({ success: true, sablon: b.sablon });
}

/** POST ayarlar → renkli baskı ve kategori yazı/renkleri */
export async function ayarlar(u: U, req: Request) {
  if (!u.can("reports.label_template")) return HATA(403, "Bu işlem için yetkiniz yok.");
  const b = await req.json().catch(() => ({}));
  const a = await V.ayarlar(u.tenantId);
  if (typeof b.renkli === "boolean") a.renkli = b.renkli;
  if (b.kategoriler && typeof b.kategoriler === "object") {
    for (const k of Object.keys(V.yapi().kategoriler)) {
      const x = b.kategoriler[k];
      if (!x) continue;
      const metin = String(x.metin ?? "").trim().slice(0, V.yapi().sinirlar.metin), renk = String(x.renk ?? "");
      if (!/^#[0-9a-fA-F]{6}$/.test(renk)) return HATA(422, "Seçimlerinizi kontrol edin.");
      a.kategoriler[k] = { metin, renk };
    }
  }
  await V.ayarKaydet(u.tenantId, u.id, a);
  return J({ success: true, renkli: a.renkli, kategoriler: a.kategoriler });
}

/** GET galeri?size=&kategori=stok → hazır tasarımlar */
export function galeriGetir(req: Request) {
  const q = new URL(req.url).searchParams, size = q.get("size");
  if (!boyutGecerli(size)) return HATA(422, "Seçimlerinizi kontrol edin.");
  return J({ tasarimlar: V.galeri(q.get("kategori") === "stok")[size] ?? [] });
}

/** Kütüphane: GET liste, POST ekle, PATCH ad, DELETE sil */
export async function kutuphane(u: U, req: Request, id?: number) {
  const T = u.tenantId, l = await V.kutuphane(T);
  const disa = (k: V.KutuphaneKaydi) => ({ id: k.id, ad: k.ad, tarih: k.tarih, sablon: k.sablon });
  if (req.method === "GET") {
    const q = new URL(req.url).searchParams;
    return J({ kayitlar: l.filter((k) => k.size === q.get("size") && k.kategori === q.get("kategori")).sort((a, b) => b.id - a.id).map(disa) });
  }
  if (!u.can("reports.label_template")) return HATA(403, "Bu işlem için yetkiniz yok.");
  const b = await req.json().catch(() => ({}));
  if (req.method === "POST") {
    const ad = String(b.ad ?? "").trim().slice(0, 60);
    if (!ad || !boyutGecerli(b.size) || !kategoriGecerli(b.kategori, true) || !sablonGecerli(b.sablon)) return HATA(422, "Seçimlerinizi kontrol edin.");
    if (l.length >= 200) return HATA(422, "Kütüphanede en çok 200 şablon tutulabilir.");
    const k: V.KutuphaneKaydi = { id: Math.max(0, ...l.map((x) => x.id)) + 1, ad, size: b.size, kategori: b.kategori, sablon: b.sablon, tarih: trZaman(new Date()), user_id: u.id };
    await V.kutuphaneKaydet(T, u.id, [...l, k]);
    return J({ success: true, kayit: disa(k) });
  }
  const k = l.find((x) => x.id === id);
  if (!k) return HATA(404, "Şablon bulunamadı.");
  if (req.method === "PATCH") {
    const ad = String(b.ad ?? "").trim().slice(0, 60);
    if (!ad) return HATA(422, "Seçimlerinizi kontrol edin.");
    k.ad = ad; k.tarih = trZaman(new Date());
    await V.kutuphaneKaydet(T, u.id, l);
    return J({ success: true, kayit: disa(k) });
  }
  if (req.method === "DELETE") {
    await V.kutuphaneKaydet(T, u.id, l.filter((x) => x.id !== id));
    return J({ success: true });
  }
  return HATA(405, "Desteklenmeyen işlem.");
}

/** Resim boyutu: PNG / JPEG / GIF / WebP başlığından */
function resimBoyutu(b: Buffer): { w: number; h: number; mime: string } | null {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), mime: "image/png" };
  if (b.length > 10 && b.toString("ascii", 0, 3) === "GIF") return { w: b.readUInt16LE(6), h: b.readUInt16LE(8), mime: "image/gif" };
  if (b.length > 30 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const t = b.toString("ascii", 12, 16);
    if (t === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3), mime: "image/webp" };
    if (t === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, mime: "image/webp" };
    if (t === "VP8L") { const n = b.readUInt32LE(21); return { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1, mime: "image/webp" }; }
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1], len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5), mime: "image/jpeg" };
      i += 2 + len;
    }
  }
  return null;
}

/** POST gorsel (multipart "gorsel", en çok 1 MB) → { id: sha256, w, h } */
export async function gorselYukle(u: U, req: Request) {
  const f = (await req.formData().catch(() => null))?.get("gorsel");
  if (!f || typeof f === "string") return HATA(422, "Resim seçin.");
  if (f.size > 1048576) return HATA(413, "Resim en çok 1 MB olabilir.");
  const buf = Buffer.from(await f.arrayBuffer()), b = resimBoyutu(buf);
  if (!b || !b.w || !b.h) return HATA(422, "Yalnız PNG, JPG, GIF ya da WebP resim yüklenebilir.");
  const id = createHash("sha256").update(buf).digest("hex");
  const g = await V.gorseller(u.tenantId);
  if (!g[id]) {
    const row = await storeBuffer(u.tenantId, buf, f.name || "etiket-resmi", b.mime, { ownerType: "quick_label", category: "label_image" });
    g[id] = { file: row.id, w: b.w, h: b.h, mime: b.mime };
    await V.gorselKaydet(u.tenantId, u.id, g);
  }
  return J({ success: true, id, w: b.w, h: b.h });
}

/** GET gorsel/{sha256} */
export async function gorselGetir(u: U, hash: string) {
  if (!/^[0-9a-f]{64}$/.test(hash)) return new Response(null, { status: 404 });
  const x = (await V.gorseller(u.tenantId))[hash];
  if (!x) return new Response(null, { status: 404 });
  const [f] = await db.select().from(schema.files).where(and(eq(schema.files.id, x.file), eq(schema.files.tenantId, u.tenantId)));
  if (!f) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await readStored(f.storagePath)), { headers: { "Content-Type": x.mime, "Cache-Control": "private, max-age=31536000, immutable" } });
}
