import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { readStored, storeFile, isFile } from "@/lib/storage";
import { getSetting, setSetting } from "@/lib/settings";
import { offerPdfHtml } from "@/lib/offer-pdf";
import YAPI from "@/db/veri/teklif-taslak/yapi.json";

/* Orijinal Teklif Taslağı düzenleyicisinin (templateEditor) sunucu tarafı.
   Metinler orijinal biçimde saklanır (intro_text → cover_letter_html …); tasarım/görsel bilgileri design jsonb içinde. */

const OT = schema.offerTemplates;
type Satir = typeof OT.$inferSelect;
export type Tasarim = {
  layout_config?: Record<string, unknown>; allow_customer_response?: boolean; color_palette?: Record<string, string>;
  imza_gorseli?: number | null; imza_govde?: Record<string, number>; user_id?: number;
};
const J = (status: number, json: unknown) => ({ status, json });
const tasarim = (s: Satir) => (s.design ?? {}) as Tasarim;
const PALET = { primary: "#1d4ed8", secondary: "#0f172a", accent: "#16a34a", text: "#111827", background: "#ffffff" };
export const EK_SINIR = YAPI.ekSinir as { adet: number; dosya: number; toplam: number };
const EK_UZANTI = ["pdf", "docx", "xlsx", "jpg", "jpeg", "png"];
const zaman = (d: Date | null | undefined) => (d ? d.toISOString().replace(/\.\d{3}Z$/, ".000000Z") : null);

export async function taslakBul(T: number, id: number) {
  if (!Number.isInteger(id)) return null;
  const [s] = await db.select().from(OT).where(and(eq(OT.id, id), eq(OT.tenantId, T), isNull(OT.deletedAt)));
  return s ?? null;
}

/** Düzenleyicinin initialForm'u (orijinal alan adları) */
export function formVerisi(s: Satir | null) {
  if (!s) return YAPI.yeniForm;
  const t = tasarim(s);
  return {
    name: s.name, intro_text: s.coverLetterHtml ?? "", terms_text: s.termsHtml ?? "", email_template: s.emailHtml ?? "", email_signature: s.signatureHtml ?? "",
    allow_customer_response: t.allow_customer_response ?? !!s.customerResponseHtml, layout_config: sirala(t.layout_config ?? YAPI.layoutDefaults, YAPI.layoutDefaults),
  };
}

export async function ekler(T: number, s: Satir | null) {
  const ids = (s?.attachmentFileIds ?? []) as number[];
  if (!ids.length) return [];
  const f = await db.select({ id: schema.files.id, name: schema.files.originalName, size: schema.files.size }).from(schema.files)
    .where(and(eq(schema.files.tenantId, T), inArray(schema.files.id, ids)));
  return ids.map((i) => f.find((x) => x.id === i)).filter(Boolean) as { id: number; name: string; size: number }[];
}

/** Orijinal GET /api/offer-templates/{id} → data (varsayılan = ilk taslak, liste ile aynı kural) */
export async function apiNesnesi(s: Satir) {
  const [ilk] = await db.select({ id: OT.id }).from(OT).where(and(eq(OT.tenantId, s.tenantId), isNull(OT.deletedAt))).orderBy(OT.id).limit(1);
  const t = tasarim(s), f = formVerisi(s) as Record<string, unknown>;
  return { id: s.id, user_id: t.user_id ?? s.createdBy ?? 1, name: s.name, intro_text: f.intro_text, terms_text: f.terms_text, email_template: f.email_template,
    allow_customer_response: f.allow_customer_response, color_palette: Object.fromEntries(Object.keys(PALET).map((k) => [k, (t.color_palette ?? PALET)[k as keyof typeof PALET]])), layout_config: f.layout_config, is_default: ilk?.id === s.id,
    created_at: zaman(s.createdAt), updated_at: zaman(s.updatedAt), deleted_at: null, email_signature: s.signatureHtml || null };
}

/** jsonb anahtar sırasını bozar; orijinal sırayı varsayılan yapıya göre geri kurar */
function sirala(v: unknown, ref: unknown): unknown {
  if (!v || typeof v !== "object" || Array.isArray(v)) return v;
  const o = v as Record<string, unknown>, r = (ref && typeof ref === "object" ? ref : {}) as Record<string, unknown>;
  const anahtar = [...Object.keys(r).filter((k) => k in o), ...Object.keys(o).filter((k) => !(k in r))];
  return Object.fromEntries(anahtar.map((k) => [k, sirala(o[k], r[k])]));
}

const metin = (v: unknown) => (typeof v === "string" ? v : "");

/** POST /api/offer-templates (id=null) · PUT /api/offer-templates/{id} */
export async function kaydet(u: { id: number; tenantId: number }, id: number | null, b: Record<string, unknown>) {
  const ad = metin(b.name).trim();
  if (!ad) return J(422, { status: "error", message: "Taslak adı zorunludur.", errors: { name: ["Taslak adı zorunludur."] } });
  if (ad.length > 255) return J(422, { status: "error", message: "Taslak adı en fazla 255 karakter olabilir.", errors: { name: ["Taslak adı en fazla 255 karakter olabilir."] } });
  const eski = id ? await taslakBul(u.tenantId, id) : null;
  if (id && !eski) return J(404, { status: "error", message: "Taslak bulunamadı." });
  const t: Tasarim = { ...(eski ? tasarim(eski) : { user_id: u.id }), allow_customer_response: b.allow_customer_response !== false,
    layout_config: b.layout_config && typeof b.layout_config === "object" ? (b.layout_config as Record<string, unknown>) : YAPI.layoutDefaults };
  const izin = b.allow_customer_response !== false;
  const yanitMetni = izin ? (eski?.customerResponseHtml || "<p>{teklif_no} numaralı teklifi inceleyip aşağıdan onaylayabilir veya reddedebilirsiniz.</p>") : "";
  const alan = { name: ad, customerResponseHtml: yanitMetni, coverLetterHtml: metin(b.intro_text), termsHtml: metin(b.terms_text), emailHtml: metin(b.email_template), signatureHtml: metin(b.email_signature), design: t };
  let s: Satir;
  if (eski) [s] = await db.update(OT).set({ ...alan, updatedAt: new Date() }).where(eq(OT.id, eski.id)).returning();
  else [s] = await db.insert(OT).values({ tenantId: u.tenantId, ...alan, createdBy: u.id }).returning();
  await audit({ tenantId: u.tenantId, entityType: "offer_template", entityId: s.id, action: eski ? "updated" : "created", actorUserId: u.id });
  return J(eski ? 200 : 201, { status: "success", success: true, message: eski ? "Taslak güncellendi." : "Taslak oluşturuldu.", data: await apiNesnesi(s) });
}

/* ───── Ek belgeler ───── */
export async function ekYukle(u: { id: number; tenantId: number }, id: number, fd: FormData | null) {
  const s = await taslakBul(u.tenantId, id);
  if (!s) return J(404, { status: "error", message: "Taslak bulunamadı." });
  const f = fd?.get("file") ?? null;
  if (!isFile(f)) return J(422, { status: "error", message: "Dosya seçin." });
  const uz = (f.name.split(".").pop() ?? "").toLowerCase();
  if (!f.name.includes(".") || !EK_UZANTI.includes(uz)) return J(422, { status: "error", message: "PDF, Word (.docx), Excel (.xlsx), JPG veya PNG seçin." });
  if (f.size > EK_SINIR.dosya) return J(422, { status: "error", message: `Dosya başına en çok ${EK_SINIR.dosya / 1048576} MB.` });
  const mevcut = await ekler(u.tenantId, s);
  if (mevcut.length >= EK_SINIR.adet) return J(422, { status: "error", message: `En çok ${EK_SINIR.adet} ek belge ekleyebilirsiniz.` });
  if (mevcut.reduce((t, e) => t + e.size, 0) + f.size > EK_SINIR.toplam) return J(422, { status: "error", message: `Ek belgelerin toplamı en çok ${EK_SINIR.toplam / 1048576} MB olabilir.` });
  const k = await storeFile({ tenantId: u.tenantId, file: f, ownerType: "offer_template", ownerId: id, category: "attachment", uploadedBy: u.id });
  await db.update(OT).set({ attachmentFileIds: [...mevcut.map((e) => e.id), k.id] }).where(eq(OT.id, id));
  return J(201, { status: "success", data: { id: k.id, name: k.originalName, size: k.size } });
}
export async function ekSil(T: number, id: number, ekId: number) {
  const s = await taslakBul(T, id);
  if (!s) return J(404, { status: "error", message: "Taslak bulunamadı." });
  const ids = ((s.attachmentFileIds ?? []) as number[]);
  if (!ids.includes(ekId)) return J(404, { status: "error", message: "Ek belge bulunamadı." });
  await db.update(OT).set({ attachmentFileIds: ids.filter((x) => x !== ekId) }).where(eq(OT.id, id));
  return J(200, { status: "success", message: "Ek belge kaldırıldı." });
}
/** save-as: kaynak taslağın seçili eklerini yeni taslağa bağlar (dosyalar paylaşılır) */
export async function ekKopyala(T: number, id: number, b: Record<string, unknown>) {
  const [s, k] = [await taslakBul(T, id), await taslakBul(T, Number(b.source_id))];
  if (!s || !k) return J(404, { status: "error", message: "Taslak bulunamadı." });
  const secili = (Array.isArray(b.attachment_ids) ? b.attachment_ids.map(Number) : []).filter((x) => ((k.attachmentFileIds ?? []) as number[]).includes(x));
  const yeni = [...new Set([...((s.attachmentFileIds ?? []) as number[]), ...secili])].slice(0, EK_SINIR.adet);
  await db.update(OT).set({ attachmentFileIds: yeni }).where(eq(OT.id, id));
  return J(200, { status: "success", data: { copied: secili.length } });
}

/* ───── İmza görselleri ───── */
async function gorselKaydet(u: { id: number; tenantId: number }, id: number, fd: FormData | null) {
  const f = fd?.get("image") ?? null;
  if (!isFile(f) || !/^image\/(png|jpe?g)$/.test(f.type)) return { hata: "PNG veya JPG seçin." };
  if (f.size > 300 * 1024) return { hata: "Görsel en çok 300 KB olabilir." };
  return { dosya: await storeFile({ tenantId: u.tenantId, file: f, ownerType: "offer_template", ownerId: id, category: "signature", uploadedBy: u.id }) };
}
async function tasarimYaz(id: number, t: Tasarim) { await db.update(OT).set({ design: t }).where(eq(OT.id, id)); }
async function dosyaYanit(T: number, fileId: number | null | undefined) {
  if (!fileId) return new Response(null, { status: 404 });
  const [f] = await db.select().from(schema.files).where(and(eq(schema.files.id, fileId), eq(schema.files.tenantId, T)));
  if (!f) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await readStored(f.storagePath)), { headers: { "Content-Type": f.mime ?? "application/octet-stream", "Cache-Control": "private, no-store" } });
}

export async function imzaGorseli(u: { id: number; tenantId: number }, id: number, yontem: string, req: Request) {
  const s = await taslakBul(u.tenantId, id);
  if (!s) return Response.json({ status: "error", message: "Taslak bulunamadı." }, { status: 404 });
  const t = tasarim(s);
  if (yontem === "GET") return dosyaYanit(u.tenantId, t.imza_gorseli);
  if (yontem === "DELETE") { await tasarimYaz(id, { ...t, imza_gorseli: null }); return Response.json({ status: "success" }); }
  const g = await gorselKaydet(u, id, await req.formData().catch(() => null));
  if ("hata" in g) return Response.json({ status: "error", message: g.hata }, { status: 422 });
  await tasarimYaz(id, { ...t, imza_gorseli: g.dosya!.id });
  return Response.json({ status: "success" }, { status: 201 });
}
export async function imzaGorseliKopyala(T: number, id: number, b: Record<string, unknown>) {
  const [s, k] = [await taslakBul(T, id), await taslakBul(T, Number(b.source_id))];
  if (!s || !k) return Response.json({ status: "error", message: "Taslak bulunamadı." }, { status: 404 });
  await tasarimYaz(id, { ...tasarim(s), imza_gorseli: tasarim(k).imza_gorseli ?? null });
  return Response.json({ status: "success" });
}
/** İmza gövdesindeki <img data-dz-imza-gorsel="N"> görselleri */
export async function imzaGovde(u: { id: number; tenantId: number }, id: number, gorselId: string | null, yontem: string, req: Request) {
  const s = await taslakBul(u.tenantId, id);
  if (!s) return Response.json({ status: "error", message: "Taslak bulunamadı." }, { status: 404 });
  const t = tasarim(s), harita = { ...(t.imza_govde ?? {}) };
  if (yontem === "GET") return dosyaYanit(u.tenantId, gorselId ? harita[gorselId] : null);
  if (yontem === "DELETE") { if (gorselId) delete harita[gorselId]; await tasarimYaz(id, { ...t, imza_govde: harita }); return Response.json({ status: "success" }); }
  if (Object.keys(harita).length >= 5) return Response.json({ status: "error", message: "İmzada en çok 5 görsel olabilir." }, { status: 422 });
  const g = await gorselKaydet(u, id, await req.formData().catch(() => null));
  if ("hata" in g) return Response.json({ status: "error", message: g.hata }, { status: 422 });
  const yeniId = String(g.dosya!.id);
  await tasarimYaz(id, { ...t, imza_govde: { ...harita, [yeniId]: g.dosya!.id } });
  return Response.json({ status: "success", data: { id: Number(yeniId) } }, { status: 201 });
}
export async function imzaGovdeKopyala(T: number, id: number, b: Record<string, unknown>) {
  const [s, k] = [await taslakBul(T, id), await taslakBul(T, Number(b.source_id))];
  if (!s || !k) return Response.json({ status: "error", message: "Taslak bulunamadı." }, { status: 404 });
  const kaynak = tasarim(k).imza_govde ?? {};
  await tasarimYaz(id, { ...tasarim(s), imza_govde: { ...(tasarim(s).imza_govde ?? {}), ...kaynak } });
  return Response.json({ status: "success", data: { map: Object.fromEntries(Object.keys(kaynak).map((x) => [x, Number(x)])) } });
}

/** POST /api/offer-templates/{id}/preview {layout_config} → {status, html} */
export async function onizle(T: number, id: number, base: string) {
  const s = await taslakBul(T, id);
  if (!s) return J(404, { status: "error", message: "Taslak bulunamadı." });
  const [ornek] = await db.select({ id: schema.offers.id }).from(schema.offers).where(and(eq(schema.offers.tenantId, T), isNull(schema.offers.deletedAt))).limit(1);
  if (!ornek) return J(422, { status: "error", message: "Önizleme için en az bir teklif bulunmalıdır." });
  const doc = await offerPdfHtml(T, ornek.id, base, s);
  return doc ? J(200, { status: "success", html: doc.html }) : J(422, { status: "error", message: "Önizleme oluşturulamadı." });
}

/* ───── Tema kütüphanesi (/api/belge-temalari) ───── */
type Tema = { id: number; tur: string; ad: string; veri: unknown; is_default: boolean; created_at: string };
const TEMA_ANAHTAR = "belge_temalari";
const temalar = async (T: number) => { const v = await getSetting<unknown>(T, TEMA_ANAHTAR, []); return (Array.isArray(v) ? v : Object.values(v ?? {})) as Tema[]; };
export async function temaListe(T: number, tur: string) {
  return J(200, { status: "success", data: (await temalar(T)).filter((t) => t.tur === tur) });
}
export async function temaEkle(u: { id: number; tenantId: number }, b: Record<string, unknown>) {
  const ad = metin(b.ad).trim(), tur = metin(b.tur) || "teklif";
  if (!ad) return J(422, { status: "error", message: "Tema adı zorunludur." });
  const l = await temalar(u.tenantId);
  if (l.some((t) => t.tur === tur && t.ad.toLocaleLowerCase("tr") === ad.toLocaleLowerCase("tr"))) return J(422, { status: "error", message: "Bu adla bir tema zaten var." });
  const yeni: Tema = { id: Math.max(0, ...l.map((t) => t.id)) + 1, tur, ad: ad.slice(0, 80), veri: b.veri ?? {}, is_default: false, created_at: new Date().toISOString() };
  await setSetting(u.tenantId, TEMA_ANAHTAR, [...l, yeni], u.id);
  return J(201, { status: "success", data: yeni });
}
export async function temaIslem(u: { id: number; tenantId: number }, id: number, islem: "varsayilan" | "sil" | "disa") {
  const l = await temalar(u.tenantId), t = l.find((x) => x.id === id);
  if (!t) return J(404, { status: "error", message: "Tema bulunamadı." });
  if (islem === "disa") return J(200, { surum: 1, tur: t.tur, ad: t.ad, veri: t.veri });
  const yeni = islem === "sil" ? l.filter((x) => x.id !== id) : l.map((x) => (x.tur === t.tur ? { ...x, is_default: x.id === id } : x));
  await setSetting(u.tenantId, TEMA_ANAHTAR, yeni, u.id);
  return J(200, { status: "success" });
}
export async function temaIceAktar(u: { id: number; tenantId: number }, fd: FormData | null) {
  const f = fd?.get("dosya") ?? null;
  if (!isFile(f) || f.size > 256 * 1024) return J(422, { status: "error", message: "Geçerli bir tema dosyası seçin." });
  try {
    const j = JSON.parse(await f.text()) as Record<string, unknown>;
    if (!j || typeof j.veri !== "object") throw new Error();
    return temaEkle(u, { ad: metin(j.ad) || f.name.replace(/\..*$/, ""), tur: metin(j.tur) || "teklif", veri: j.veri });
  } catch { return J(422, { status: "error", message: "Tema dosyası okunamadı." }); }
}
