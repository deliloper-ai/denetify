import "server-only";
/* Orijinal /api/products uçları (Ürün & Hizmetlerim): liste (DataTables biçimi), tekil, ekle/güncelle, sil,
   CSV dışa aktarma, CSV/XLSX içe aktarma ve içe aktarma şablonu. Yanıt biçimleri orijinalden okunmuştur. */
import { and, asc, count, eq, gte, ilike, inArray, isNull, lte, or, type SQL } from "drizzle-orm";
import ExcelJS from "exceljs";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";

const P = schema.products, D = schema.departments;
type Urun = typeof P.$inferSelect;
type Dep = typeof D.$inferSelect;

const lt = (d: Date | null) => (d ? d.toISOString().replace(/\.(\d{3})Z$/, ".$1000Z") : null);
const para = (v: string | null) => (v == null ? null : Number(v).toFixed(2));
const benzer = (v: string) => `%${v.replace(/[\\%_]/g, (x) => "\\" + x)}%`;
const tabani = (T: number) => and(eq(P.tenantId, T), isNull(P.deletedAt));

/** Orijinal departman JSON'u (detay/düzenle sayfalarına gömülen tam biçim) */
export const departmanJson = (d: Dep) => ({
  id: d.id, name: d.name, code: d.code, description: d.description, is_active: d.isActive, manager_id: d.managerId, backup_manager_id: d.deputyId,
  created_at: lt(d.createdAt), updated_at: lt(d.updatedAt), deleted_at: null,
});

/** Orijinal Product modelinin JSON'u; liste satırında departman yalnız {id, name} */
export function urunJson(r: Urun, dep: { id: number; name: string } | Record<string, unknown> | null) {
  return {
    id: r.id, department_id: r.departmentId, service_name: r.serviceName, service_code: r.serviceCode, description: r.description,
    control_period: r.controlPeriodMonths, is_accredited: r.isAccredited, inspection_duration: r.inspectionDurationMin,
    price: para(r.price), tax_rate: para(r.taxRate), has_multiple_points: r.hasMultiplePoints, additional_point_price: para(r.extraPointPrice),
    additional_point_duration: r.extraPointDurationMin, is_active: r.isActive, created_at: lt(r.createdAt), updated_at: lt(r.updatedAt), deleted_at: null,
    department: dep,
  };
}

/** Sütun süzgeçleri (liste ve CSV dışa aktarma ortak) */
function suzgec(T: number, q: Record<string, string>) {
  const k: (SQL | undefined)[] = [tabani(T)];
  const ara = (q.service_query ?? q["search[value]"] ?? q.search ?? "").trim();
  if (ara) k.push(or(ilike(P.serviceName, benzer(ara)), ilike(P.serviceCode, benzer(ara))));
  if (q.department_name?.trim()) k.push(ilike(D.name, benzer(q.department_name.trim())));
  if (q.price_min !== undefined && q.price_min !== "" && Number.isFinite(Number(q.price_min))) k.push(gte(P.price, String(Number(q.price_min))));
  if (q.price_max !== undefined && q.price_max !== "" && Number.isFinite(Number(q.price_max))) k.push(lte(P.price, String(Number(q.price_max))));
  if (q.inspection_duration !== undefined && q.inspection_duration !== "" && Number.isInteger(Number(q.inspection_duration))) k.push(eq(P.inspectionDurationMin, Number(q.inspection_duration)));
  if (q.is_accredited === "1" || q.is_accredited === "0") k.push(eq(P.isAccredited, q.is_accredited === "1"));
  if (q.is_active === "1" || q.is_active === "0") k.push(eq(P.isActive, q.is_active === "1"));
  return and(...k);
}

export async function urunListe(T: number, q: Record<string, string>) {
  const start = Math.max(0, Number(q.start) || 0);
  const length = Math.min(500, Math.max(1, Number(q.length ?? q.per_page) || 25));
  const k = suzgec(T, q);
  const [[{ toplam }], [{ n }], rows] = await Promise.all([
    db.select({ toplam: count() }).from(P).where(tabani(T)),
    db.select({ n: count() }).from(P).innerJoin(D, eq(D.id, P.departmentId)).where(k),
    db.select({ p: P, dId: D.id, dAd: D.name }).from(P).innerJoin(D, eq(D.id, P.departmentId)).where(k).orderBy(asc(P.id)).limit(length).offset(start),
  ]);
  return {
    status: "success",
    data: { data: rows.map((r) => urunJson(r.p, { id: r.dId, name: r.dAd })), recordsTotal: String(toplam), recordsFiltered: Number(n), draw: String(q.draw ?? "1") },
  };
}

/** Detay / düzenle / farklı kaydet sayfaları için ürün + tam departman */
export async function urunGetir(T: number, id: number) {
  const [r] = await db.select({ p: P, d: D }).from(P).innerJoin(D, eq(D.id, P.departmentId)).where(and(eq(P.id, id), tabani(T)));
  return r ?? null;
}

/* ───────── Kayıt ───────── */
type Govde = Record<string, unknown>;
const sayi = (v: unknown) => (v === null || v === undefined || v === "" || (typeof v === "number" && Number.isNaN(v)) ? null : Number(v));

async function dogrula(T: number, g: Govde) {
  const e: Record<string, string[]> = {};
  const ad = typeof g.service_name === "string" ? g.service_name.trim() : "";
  if (!ad) e.service_name = ["Hizmet adı alanı zorunludur."];
  else if (ad.length > 255) e.service_name = ["Hizmet adı en fazla 255 karakter olabilir."];
  const kod = typeof g.service_code === "string" && g.service_code.trim() ? g.service_code.trim() : null;
  if (kod && kod.length > 32) e.service_code = ["Hizmet kodu en fazla 32 karakter olabilir."];
  const depId = sayi(g.department_id);
  if (depId == null || !Number.isInteger(depId)) e.department_id = ["Departman alanı zorunludur."];
  else {
    const [d] = await db.select({ id: D.id }).from(D).where(and(eq(D.id, depId), eq(D.tenantId, T)));
    if (!d) e.department_id = ["Seçilen departman geçersiz."];
  }
  const periyot = sayi(g.control_period);
  if (periyot == null || !Number.isInteger(periyot)) e.control_period = ["Kontrol periyodu alanı zorunludur."];
  else if (periyot < 1 || periyot > 120) e.control_period = ["Kontrol periyodu 1 ile 120 arasında olmalıdır."];
  const sure = sayi(g.inspection_duration);
  if (sure != null && (!Number.isInteger(sure) || sure < 0)) e.inspection_duration = ["Muayene süresi 0 veya daha büyük bir tam sayı olmalıdır."];
  const fiyat = sayi(g.price);
  if (fiyat == null || !Number.isFinite(fiyat)) e.price = ["Fiyat alanı zorunludur."];
  else if (fiyat < 0) e.price = ["Fiyat 0 veya daha büyük olmalıdır."];
  const kdv = sayi(g.tax_rate) ?? 20;
  if (!Number.isFinite(kdv) || kdv < 0 || kdv > 100) e.tax_rate = ["KDV oranı 0 ile 100 arasında olmalıdır."];
  const coklu = !!g.has_multiple_points;
  const ekFiyat = coklu ? sayi(g.additional_point_price) : null;
  if (coklu && (ekFiyat == null || !Number.isFinite(ekFiyat))) e.additional_point_price = ["Çoklu nokta seçiliyken ek nokta fiyatı zorunludur."];
  else if (ekFiyat != null && ekFiyat < 0) e.additional_point_price = ["Ek nokta fiyatı 0 veya daha büyük olmalıdır."];
  const ekSure = coklu ? sayi(g.additional_point_duration) : null;
  if (ekSure != null && (!Number.isInteger(ekSure) || ekSure < 0 || ekSure > 1440)) e.additional_point_duration = ["Ek nokta süresi 0 ile 1440 arasında olmalıdır."];
  const dokumanlar = Array.isArray(g.documentation_ids) ? g.documentation_ids.map(Number).filter((x) => Number.isInteger(x) && x > 0) : [];
  const veri = {
    serviceName: ad, serviceCode: kod, departmentId: depId ?? 0, controlPeriodMonths: periyot, description: typeof g.description === "string" && g.description.trim() ? g.description : null,
    inspectionDurationMin: sure ?? 0, isAccredited: !!g.is_accredited, price: String(fiyat ?? 0), taxRate: String(kdv), hasMultiplePoints: coklu,
    extraPointPrice: ekFiyat == null ? null : String(ekFiyat), extraPointDurationMin: ekSure, isActive: g.is_active !== false,
  };
  return { e, veri, dokumanlar };
}
const hata422 = (errors: Record<string, string[]>) => ({ durum: 422, json: { status: "error", message: Object.values(errors)[0][0], errors } });

export async function urunKaydet(T: number, userId: number, id: number | null, g: Govde) {
  const { e, veri, dokumanlar } = await dogrula(T, g);
  if (Object.keys(e).length) return hata422(e);
  if (id) {
    const [r] = await db.update(P).set({ ...veri, updatedAt: new Date() }).where(and(eq(P.id, id), tabani(T))).returning();
    if (!r) return { durum: 404, json: { status: "error", message: "Ürün/Hizmet bulunamadı" } };
    await audit({ tenantId: T, entityType: "product", entityId: id, action: "updated", actorUserId: userId });
    return { durum: 200, json: { status: "success", message: "Ürün/Hizmet başarıyla güncellendi", data: urunJson(r, null) } };
  }
  const [r] = await db.insert(P).values({ ...veri, tenantId: T }).returning();
  if (dokumanlar.length) {
    const Dk = schema.documentations;
    const gecerli = await db.select({ id: Dk.id }).from(Dk).where(and(eq(Dk.tenantId, T), inArray(Dk.id, dokumanlar), isNull(Dk.deletedAt)));
    if (gecerli.length) await db.insert(schema.productDocumentations).values(gecerli.map((x) => ({ productId: r.id, documentationId: x.id }))).onConflictDoNothing();
  }
  await audit({ tenantId: T, entityType: "product", entityId: r.id, action: "created", actorUserId: userId });
  return { durum: 201, json: { status: "success", message: "Ürün/Hizmet başarıyla oluşturuldu", data: urunJson(r, null) } };
}

export async function urunSil(T: number, userId: number, id: number) {
  const [r] = await db.update(P).set({ deletedAt: new Date() }).where(and(eq(P.id, id), tabani(T))).returning({ id: P.id });
  if (!r) return { durum: 404, json: { status: "error", message: "Ürün/Hizmet bulunamadı" } };
  await audit({ tenantId: T, entityType: "product", entityId: id, action: "deleted", actorUserId: userId });
  return { durum: 200, json: { status: "success", message: "Ürün/Hizmet başarıyla silindi" } };
}

/* ───────── CSV ───────── */
export const CSV_BASLIK = ["Hizmet Kodu", "Hizmet Adı", "Departman", "Açıklama", "Kontrol Periyodu", "Akreditasyon (Evet/Hayır)", "Muayene Süresi (dk)", "Fiyat", "KDV Oranı (%)", "Çoklu Nokta (Evet/Hayır)", "Ek Nokta Fiyatı", "Ek Nokta Süresi (dk)", "Durum (Aktif/Pasif)"];
/** PHP fputcsv(…, ';') ile aynı tırnaklama: ayraç, tırnak, boşluk, sekme ya da satır sonu içeren alan tırnaklanır */
const alan = (v: string) => (/[;"\s\\]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const csvSatir = (a: (string | number | null)[]) => a.map((x) => alan(x == null ? "" : String(x))).join(";") + "\n";
const trPara = (v: string | null) => (v == null ? "" : Number(v).toFixed(2).replace(".", ","));
const BOM = "﻿";

export async function urunCsv(T: number, q: Record<string, string>) {
  const rows = await db.select({ p: P, dAd: D.name }).from(P).innerJoin(D, eq(D.id, P.departmentId)).where(suzgec(T, q)).orderBy(asc(P.id));
  let s = BOM + csvSatir(CSV_BASLIK);
  for (const { p, dAd } of rows)
    s += csvSatir([p.serviceCode, p.serviceName, dAd, p.description, p.controlPeriodMonths, p.isAccredited ? "Evet" : "Hayır", p.inspectionDurationMin, trPara(p.price), trPara(p.taxRate),
      p.hasMultiplePoints ? "Evet" : "Hayır", trPara(p.extraPointPrice), p.extraPointDurationMin, p.isActive ? "Aktif" : "Pasif"]);
  const t = new Date(Date.now() + 3 * 3600e3).toISOString();
  return { metin: s, ad: `urunler-${t.slice(0, 10).replace(/-/g, "")}-${t.slice(11, 19).replace(/:/g, "")}.csv` };
}
export const urunSablon = () => BOM + csvSatir(CSV_BASLIK) + csvSatir(["ORNEK-001", "ORNEK Muayene Hizmeti", "Departman Adı", "ORNEK açıklama", 12, "Hayır", 60, "1250,00", 20, "Hayır", "", "", "Aktif"]);

/* ───────── İçe aktarma ───────── */
const katla = (s: string) => s.replace(/[İIı]/g, "i").replace(/[Şş]/g, "s").replace(/[Ğğ]/g, "g").replace(/[Üü]/g, "u").replace(/[Öö]/g, "o").replace(/[Çç]/g, "c").toLowerCase().replace(/\s+/g, " ").trim();
const ALAN: Record<string, string> = Object.fromEntries([
  ["hizmet kodu", "kod"], ["hizmet adi", "ad"], ["departman", "dep"], ["aciklama", "aciklama"], ["kontrol periyodu", "periyot"], ["akreditasyon (evet/hayir)", "ak"], ["akreditasyon", "ak"],
  ["muayene suresi (dk)", "sure"], ["muayene suresi", "sure"], ["fiyat", "fiyat"], ["kdv orani (%)", "kdv"], ["kdv orani", "kdv"], ["coklu nokta (evet/hayir)", "coklu"], ["coklu nokta", "coklu"],
  ["ek nokta fiyati", "ekFiyat"], ["ek nokta suresi (dk)", "ekSure"], ["ek nokta suresi", "ekSure"], ["durum (aktif/pasif)", "durum"], ["durum", "durum"],
]);
/** "1250,50" / "1.250,50" / "1250.50" → 1250.5 */
const trSayi = (s: string) => {
  const t = s.trim();
  if (!t) return null;
  const n = Number(/,/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? n : NaN;
};
const evet = (s: string) => /^(evet|e|1|true|var)$/i.test(katla(s));
function csvAyir(metin: string) {
  const t = metin.replace(/^﻿/, "");
  const ilk = t.split(/\r?\n/, 1)[0] ?? "";
  const ayrac = (ilk.match(/;/g)?.length ?? 0) >= (ilk.match(/,/g)?.length ?? 0) ? ";" : ",";
  const satirlar: string[][] = [];
  let s: string[] = [], a = "", tirnak = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (tirnak) { if (c === '"') { if (t[i + 1] === '"') { a += '"'; i++; } else tirnak = false; } else a += c; continue; }
    if (c === '"') tirnak = true;
    else if (c === ayrac) { s.push(a); a = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; s.push(a); satirlar.push(s); s = []; a = ""; }
    else a += c;
  }
  if (a !== "" || s.length) { s.push(a); satirlar.push(s); }
  return satirlar;
}
async function xlsxAyir(buf: ArrayBuffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.worksheets[0];
  const out: string[][] = [];
  ws?.eachRow({ includeEmpty: true }, (row) => {
    const v: string[] = [];
    for (let i = 1; i <= ws.columnCount; i++) {
      const x = row.getCell(i).value;
      v.push(x == null ? "" : typeof x === "object" && "text" in x ? String(x.text) : typeof x === "object" && "result" in x ? String(x.result ?? "") : x instanceof Date ? x.toISOString().slice(0, 10) : String(x));
    }
    out.push(v);
  });
  return out;
}

export async function urunIceAktar(T: number, userId: number, fd: FormData | null) {
  const f = fd?.get("file");
  const tekrar = fd?.get("duplicate") === "update" ? "update" : "skip";
  const deneme = fd?.get("dry_run") === "1";
  const red = (m: string) => ({ durum: 422, json: { success: false, message: m, errors: { file: [m] } } });
  if (!f || typeof f === "string") return red("Dosya seçilmedi.");
  if (!/\.(csv|txt|xlsx)$/i.test(f.name)) return red("Dosya CSV, TXT ya da XLSX olmalıdır.");
  if (f.size > 2 * 1024 * 1024) return red("Dosya en fazla 2 MB olabilir.");
  let satirlar: string[][];
  try { satirlar = /\.xlsx$/i.test(f.name) ? await xlsxAyir(await f.arrayBuffer()) : csvAyir(new TextDecoder("utf-8").decode(await f.arrayBuffer())); }
  catch { return red("Dosya okunamadı."); }
  satirlar = satirlar.filter((s, i) => i === 0 || s.some((x) => x.trim()));
  if (satirlar.length < 2) return red("Dosyada veri satırı bulunamadı.");
  if (satirlar.length - 1 > 1000) return red("En fazla 1000 satır içe aktarılabilir.");
  const sutun = satirlar[0].map((b) => ALAN[katla(b)] ?? null);
  for (const z of ["ad", "dep", "periyot", "fiyat"]) if (!sutun.includes(z)) return red(`Zorunlu sütun eksik: ${({ ad: "Hizmet Adı", dep: "Departman", periyot: "Kontrol Periyodu", fiyat: "Fiyat" } as Record<string, string>)[z]}`);
  const deps = await db.select({ id: D.id, name: D.name }).from(D).where(eq(D.tenantId, T));
  const depAd = new Map(deps.map((d) => [katla(d.name), d.id]));
  const mevcut = await db.select({ id: P.id, kod: P.serviceCode, ad: P.serviceName, dep: P.departmentId }).from(P).where(tabani(T));
  const kodla = new Map(mevcut.filter((m) => m.kod).map((m) => [katla(m.kod!), m.id]));
  const adla = new Map(mevcut.map((m) => [`${katla(m.ad)}|${m.dep}`, m.id]));
  const errors: { row: number; message: string }[] = [], skipped_rows: { row: number; message: string }[] = [];
  let created = 0, updated = 0;
  for (let i = 1; i < satirlar.length; i++) {
    const row = i + 1;
    const o: Record<string, string> = {};
    sutun.forEach((k, j) => { if (k) o[k] = (satirlar[i][j] ?? "").trim(); });
    const depId = depAd.get(katla(o.dep ?? ""));
    if (!o.ad) { errors.push({ row, message: "Hizmet adı boş." }); continue; }
    if (!depId) { errors.push({ row, message: `Departman bulunamadı: ${o.dep || "(boş)"}` }); continue; }
    const periyot = trSayi(o.periyot ?? ""), fiyat = trSayi(o.fiyat ?? ""), kdv = trSayi(o.kdv ?? ""), sure = trSayi(o.sure ?? ""), ekFiyat = trSayi(o.ekFiyat ?? ""), ekSure = trSayi(o.ekSure ?? "");
    if (periyot == null || !Number.isInteger(periyot) || periyot < 1 || periyot > 120) { errors.push({ row, message: "Kontrol periyodu 1-120 arası tam sayı olmalı." }); continue; }
    if (fiyat == null || Number.isNaN(fiyat) || fiyat < 0) { errors.push({ row, message: "Fiyat geçersiz." }); continue; }
    if (kdv != null && (Number.isNaN(kdv) || kdv < 0 || kdv > 100)) { errors.push({ row, message: "KDV oranı 0-100 arası olmalı." }); continue; }
    if (sure != null && (!Number.isInteger(sure) || sure < 0)) { errors.push({ row, message: "Muayene süresi geçersiz." }); continue; }
    const coklu = evet(o.coklu ?? "");
    if (coklu && (ekFiyat == null || Number.isNaN(ekFiyat) || ekFiyat < 0)) { errors.push({ row, message: "Çoklu nokta için ek nokta fiyatı zorunlu." }); continue; }
    if (coklu && ekSure != null && (!Number.isInteger(ekSure) || ekSure < 0 || ekSure > 1440)) { errors.push({ row, message: "Ek nokta süresi 0-1440 arası olmalı." }); continue; }
    const veri = {
      serviceName: o.ad, serviceCode: o.kod || null, departmentId: depId, description: o.aciklama || null, controlPeriodMonths: periyot, isAccredited: evet(o.ak ?? ""),
      inspectionDurationMin: sure ?? 0, price: String(fiyat), taxRate: String(kdv ?? 20), hasMultiplePoints: coklu,
      extraPointPrice: coklu && ekFiyat != null ? String(ekFiyat) : null, extraPointDurationMin: coklu ? ekSure : null, isActive: !/^pasif$/i.test(katla(o.durum ?? "")),
    };
    const var_ = veri.serviceCode ? kodla.get(katla(veri.serviceCode)) : adla.get(`${katla(veri.serviceName)}|${depId}`);
    if (var_) {
      if (tekrar === "skip") { skipped_rows.push({ row, message: veri.serviceCode ? `Aynı kod zaten kayıtlı: ${veri.serviceCode}` : "Aynı ad ve departmanla kayıt zaten var." }); continue; }
      if (!deneme) await db.update(P).set({ ...veri, updatedAt: new Date() }).where(eq(P.id, var_));
      updated++;
    } else {
      if (!deneme) {
        const [r] = await db.insert(P).values({ ...veri, tenantId: T }).returning({ id: P.id });
        if (veri.serviceCode) kodla.set(katla(veri.serviceCode), r.id);
        adla.set(`${katla(veri.serviceName)}|${depId}`, r.id);
      }
      created++;
    }
  }
  if (!deneme && (created || updated)) await audit({ tenantId: T, entityType: "product", entityId: 0, action: "imported", actorUserId: userId, meta: { created, updated } });
  const data = { total_rows: satirlar.length - 1, created, updated, skipped: skipped_rows.length, error_count: errors.length, errors, skipped_rows };
  return { durum: 200, json: { success: true, message: deneme ? "Önizleme hazır." : `${created} kayıt eklendi, ${updated} kayıt güncellendi.`, data } };
}
