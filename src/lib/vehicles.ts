import "server-only";
import { and, asc, count, desc, eq, gte, ilike, isNotNull, isNull, lt, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { isFile, storeFile } from "@/lib/storage";
import { localDate } from "@/lib/utils";

/* Orijinal /api/vehicles ve /api/vehicles/fleet/* sözleşmesi.
   Veritabanı değerleri orijinal API değerlerine eşlenir: status passive↔inactive,
   inspectionDue→next_inspection_date, emissionDue→next_emission_date, insuranceDue→insurance_end_date, cascoDue→kasko_end_date. */

type U = { id: number; tenantId: number; can: (k: string) => boolean };
const V = schema.vehicles, L = schema.vehicleLogs, F = schema.vehicleFuelLogs;
const STATUS_API = { active: "active", passive: "inactive", sold: "sold" } as const;
const STATUS_DB = { active: "active", inactive: "passive", sold: "sold" } as const;
export const VADE = [["inspection", "inspectionDue", "Muayene"], ["emission", "emissionDue", "Emisyon"], ["insurance", "insuranceDue", "Sigorta"], ["kasko", "cascoDue", "Kasko"]] as const;
export const KAYIT_TUR: Record<string, string> = { inspection: "Muayene", emission: "Emisyon", insurance: "Trafik Sigortası", casco: "Kasko", service: "Servis / Bakım", damage: "Hasar", other: "Diğer" };
const LOG_ALAN = { inspection: "inspectionDue", emission: "emissionDue", insurance: "insuranceDue", casco: "cascoDue" } as const;

type Arac = typeof V.$inferSelect;
export function aracJson(v: Arac) {
  return {
    id: v.id, plate_number: v.plateNumber, vehicle_type: v.vehicleType, brand: v.brand, model: v.model, model_year: v.modelYear,
    status: STATUS_API[v.status], notes: v.notes, ruhsat_url: v.licenseFileId ? `/files/${v.licenseFileId}?inline=1` : null,
    next_inspection_date: v.inspectionDue, next_emission_date: v.emissionDue, insurance_end_date: v.insuranceDue, kasko_end_date: v.cascoDue,
    fuel_type: v.fuelType, consumption_per_100: v.consumptionPer100 ? Number(v.consumptionPer100) : null, assigned_user_id: v.assignedUserId,
    scan_token: v.scanToken, created_at: v.createdAt, updated_at: v.updatedAt,
  };
}
export type AracJson = ReturnType<typeof aracJson>;

const hata = (message: string, errors?: Record<string, string[]>, status = 422) => ({ status, json: { success: false, message, ...(errors ? { errors } : {}) } });
const str = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" ? v.trim() : ""; };
const tarihMi = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
const plaka = (s: string) => s.toLocaleUpperCase("tr").replace(/\s+/g, " ").trim();

export async function aracGetir(u: U, id: number) {
  const [v] = await db.select().from(V).where(and(eq(V.id, id), eq(V.tenantId, u.tenantId), isNull(V.deletedAt)));
  return v ? aracJson(v) : null;
}

/** GET /api/vehicles — DataTables biçimi */
export async function aracListe(u: U, q: Record<string, string>) {
  const start = Math.max(0, Number(q.start) || 0), length = Math.min(100, Math.max(1, Number(q.length) || 25));
  const today = localDate(), soon = new Date(Date.parse(today) + 30 * 864e5).toISOString().slice(0, 10);
  const taban = and(eq(V.tenantId, u.tenantId), isNull(V.deletedAt));
  const k: (SQL | undefined)[] = [taban];
  const like = (s: string) => `%${s.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
  if (q.vehicle_info) k.push(or(ilike(V.brand, like(q.vehicle_info)), ilike(V.model, like(q.vehicle_info))));
  if (q.plate_number) k.push(ilike(V.plateNumber, like(q.plate_number)));
  if (q.vehicle_type === "private" || q.vehicle_type === "commercial") k.push(eq(V.vehicleType, q.vehicle_type));
  if (q.status in STATUS_DB) k.push(eq(V.status, STATUS_DB[q.status as keyof typeof STATUS_DB]));
  for (const [t, alan] of VADE) {
    const s = q[`${t}_state`], c = V[alan];
    if (s === "due") k.push(lt(c, today));
    else if (s === "soon") k.push(and(gte(c, today), lte(c, soon)));
    else if (s === "ok") k.push(sql`${c} > ${soon}`);
    else if (s === "none") k.push(isNull(c));
  }
  const [[{ total }], [{ filtered }]] = await Promise.all([db.select({ total: count() }).from(V).where(taban), db.select({ filtered: count() }).from(V).where(and(...k))]);
  const rows = await db.select().from(V).where(and(...k)).orderBy(desc(V.id)).limit(length).offset(start);
  return { data: rows.map(aracJson), recordsTotal: Number(total), recordsFiltered: Number(filtered), draw: Number(q.draw) || 1 };
}

/** POST /api/vehicles ve /api/vehicles/{id} */
export async function aracKaydet(u: U, id: number | null, fd: FormData) {
  const e: Record<string, string[]> = {};
  const onceki = id ? (await db.select().from(V).where(and(eq(V.id, id), eq(V.tenantId, u.tenantId), isNull(V.deletedAt))))[0] : null;
  if (id && !onceki) return hata("Araç bulunamadı.", undefined, 404);
  const p = plaka(str(fd, "plate_number"));
  if (!p) e.plate_number = ["Plaka alanı zorunludur."];
  else if (p.length > 16) e.plate_number = ["Plaka en fazla 16 karakter olabilir."];
  else {
    const [dupe] = await db.select({ id: V.id }).from(V).where(and(eq(V.tenantId, u.tenantId), eq(V.plateNumber, p), isNull(V.deletedAt), id ? ne(V.id, id) : undefined));
    if (dupe) e.plate_number = ["Bu plaka zaten kayıtlı."];
  }
  const tip = str(fd, "vehicle_type");
  if (tip !== "private" && tip !== "commercial") e.vehicle_type = ["Araç tipi alanı zorunludur."];
  const yil = str(fd, "model_year");
  const maxYil = new Date().getFullYear() + 1;
  if (yil && (!/^\d{4}$/.test(yil) || +yil < 1900 || +yil > maxYil)) e.model_year = [`Model yılı 1900 ile ${maxYil} arasında olmalıdır.`];
  const durum = str(fd, "status") || "active";
  if (!(durum in STATUS_DB)) e.status = ["Geçerli bir durum seçiniz."];
  const ruhsat = fd.get("ruhsat");
  if (isFile(ruhsat) && ruhsat.size > 10 * 1024 * 1024) e.ruhsat = ["Ruhsat belgesi en fazla 10 MB olabilir."];
  else if (isFile(ruhsat) && !/\.(pdf|jpe?g|png)$/i.test(ruhsat.name)) e.ruhsat = ["Ruhsat belgesi PDF, JPG veya PNG olmalıdır."];
  if (Object.keys(e).length) return hata(Object.values(e)[0][0], e);
  const licenseFileId = isFile(ruhsat) ? (await storeFile({ tenantId: u.tenantId, file: ruhsat, ownerType: "vehicle", ownerId: id ?? undefined, category: "document", uploadedBy: u.id })).id : undefined;
  const values = {
    plateNumber: p, vehicleType: tip as "private" | "commercial", brand: str(fd, "brand") || null, model: str(fd, "model") || null,
    modelYear: yil ? Number(yil) : null, status: STATUS_DB[durum as keyof typeof STATUS_DB], notes: str(fd, "notes") || null,
    ...(licenseFileId ? { licenseFileId } : {}),
  };
  if (onceki) {
    await db.update(V).set(values).where(eq(V.id, onceki.id));
    await audit({ tenantId: u.tenantId, entityType: "vehicle", entityId: onceki.id, action: "updated", actorUserId: u.id });
    return { status: 200, json: { success: true, message: "Araç başarıyla güncellendi.", data: await aracGetir(u, onceki.id) } };
  }
  const [r] = await db.insert(V).values({ ...values, tenantId: u.tenantId, scanToken: randomBytes(24).toString("base64url").slice(0, 32) }).returning({ id: V.id });
  await audit({ tenantId: u.tenantId, entityType: "vehicle", entityId: r.id, action: "created", actorUserId: u.id });
  return { status: 201, json: { success: true, message: "Araç başarıyla oluşturuldu.", data: await aracGetir(u, r.id) } };
}

export async function aracSil(u: U, id: number) {
  const [v] = await db.select({ id: V.id }).from(V).where(and(eq(V.id, id), eq(V.tenantId, u.tenantId), isNull(V.deletedAt)));
  if (!v) return hata("Araç bulunamadı.", undefined, 404);
  await db.update(V).set({ deletedAt: new Date() }).where(eq(V.id, id));
  await audit({ tenantId: u.tenantId, entityType: "vehicle", entityId: id, action: "deleted", actorUserId: u.id });
  return { status: 200, json: { success: true, message: "Araç silindi" } };
}

/* ───────── Kayıtlar (muayene/emisyon/sigorta/kasko/servis/hasar) ───────── */
export async function kayitlar(u: U, vehicleId: number) {
  const rows = await db.select({ l: L, by: schema.users.name }).from(L).leftJoin(schema.users, eq(schema.users.id, L.userId))
    .where(and(eq(L.vehicleId, vehicleId), eq(L.tenantId, u.tenantId))).orderBy(desc(L.happenedOn), desc(L.id));
  return rows.map(({ l, by }) => ({ id: l.id, type: l.kind, type_label: KAYIT_TUR[l.kind] ?? l.kind, date: l.happenedOn, valid_until: l.validUntil, cost: l.cost ? Number(l.cost) : null, notes: l.notes, file_url: l.fileId ? `/files/${l.fileId}?inline=1` : null, user: by }));
}
/** Kayıt silinince ilgili vade, kalan en yeni kaydın geçerlilik tarihine döner */
async function vadeTazele(vehicleId: number, kind: string) {
  const alan = LOG_ALAN[kind as keyof typeof LOG_ALAN];
  if (!alan) return;
  const [son] = await db.select({ v: L.validUntil }).from(L).where(and(eq(L.vehicleId, vehicleId), eq(L.kind, kind), isNotNull(L.validUntil))).orderBy(desc(L.happenedOn), desc(L.id)).limit(1);
  await db.update(V).set({ [alan]: son?.v ?? null }).where(eq(V.id, vehicleId));
}
export async function kayitEkle(u: U, vehicleId: number, fd: FormData) {
  if (!(await aracGetir(u, vehicleId))) return hata("Araç bulunamadı.", undefined, 404);
  const e: Record<string, string[]> = {};
  const tur = str(fd, "type");
  if (!(tur in KAYIT_TUR)) e.type = ["Kayıt türü alanı zorunludur."];
  const tarih = str(fd, "date");
  if (!tarihMi(tarih)) e.date = ["Tarih alanı zorunludur."];
  const bitis = str(fd, "valid_until");
  if (bitis && !tarihMi(bitis)) e.valid_until = ["Geçerli bir tarih giriniz."];
  else if (bitis && tarihMi(tarih) && bitis < tarih) e.valid_until = ["Bitiş tarihi işlem tarihinden önce olamaz."];
  if (tur in LOG_ALAN && !bitis) e.valid_until = ["Bu kayıt türü için geçerlilik bitiş tarihi zorunludur."];
  const tutar = str(fd, "cost").replace(",", ".");
  if (tutar && (isNaN(Number(tutar)) || Number(tutar) < 0)) e.cost = ["Tutar geçerli bir sayı olmalıdır."];
  const f = fd.get("file");
  if (isFile(f) && f.size > 10 * 1024 * 1024) e.file = ["Belge en fazla 10 MB olabilir."];
  if (Object.keys(e).length) return hata(Object.values(e)[0][0], e);
  const fileId = isFile(f) ? (await storeFile({ tenantId: u.tenantId, file: f, ownerType: "vehicle", ownerId: vehicleId, category: "document", uploadedBy: u.id })).id : null;
  await db.insert(L).values({ tenantId: u.tenantId, vehicleId, kind: tur, happenedOn: tarih, validUntil: bitis || null, cost: tutar ? Number(tutar).toFixed(2) : null, notes: str(fd, "notes") || null, fileId, userId: u.id });
  await vadeTazele(vehicleId, tur);
  await audit({ tenantId: u.tenantId, entityType: "vehicle", entityId: vehicleId, action: "log_added", actorUserId: u.id, meta: { kind: tur } });
  return { status: 201, json: { success: true, message: "Kayıt eklendi." } };
}
export async function kayitSil(u: U, vehicleId: number, id: number) {
  const [l] = await db.select().from(L).where(and(eq(L.id, id), eq(L.vehicleId, vehicleId), eq(L.tenantId, u.tenantId)));
  if (!l) return hata("Kayıt bulunamadı.", undefined, 404);
  await db.delete(L).where(eq(L.id, id));
  await vadeTazele(vehicleId, l.kind);
  await audit({ tenantId: u.tenantId, entityType: "vehicle", entityId: vehicleId, action: "log_deleted", actorUserId: u.id, meta: { kind: l.kind } });
  return { status: 200, json: { success: true, message: "Kayıt silindi." } };
}

/* ───────── Yakıt ───────── */
export async function yakitlar(u: U, vehicleId: number) {
  const rows = await db.select({ f: F, by: schema.users.name }).from(F).leftJoin(schema.users, eq(schema.users.id, F.userId))
    .where(and(eq(F.vehicleId, vehicleId), eq(F.tenantId, u.tenantId))).orderBy(desc(F.filledOn), desc(F.id));
  return rows.map(({ f, by }) => ({ id: f.id, date: f.filledOn, liters: Number(f.liters), unit_price: Number(f.unitPrice), total: Number(f.total), odometer: f.odometer, user: by }));
}
export async function yakitEkle(u: U, vehicleId: number, fd: FormData) {
  if (!(await aracGetir(u, vehicleId))) return hata("Araç bulunamadı.", undefined, 404);
  const e: Record<string, string[]> = {};
  const tarih = str(fd, "date"), litre = Number(str(fd, "liters").replace(",", ".")), fiyat = Number(str(fd, "unit_price").replace(",", "."));
  const km = str(fd, "odometer");
  if (!tarihMi(tarih)) e.date = ["Tarih alanı zorunludur."];
  else if (tarih > localDate()) e.date = ["Tarih bugünden ileri olamaz."];
  if (!(litre > 0)) e.liters = ["Litre 0'dan büyük olmalıdır."];
  if (!(fiyat > 0)) e.unit_price = ["Birim fiyat 0'dan büyük olmalıdır."];
  if (km && !/^\d+$/.test(km)) e.odometer = ["Kilometre tam sayı olmalıdır."];
  if (Object.keys(e).length) return hata(Object.values(e)[0][0], e);
  const total = (litre * fiyat).toFixed(2);
  await db.insert(F).values({ tenantId: u.tenantId, vehicleId, filledOn: tarih, liters: litre.toFixed(2), unitPrice: fiyat.toFixed(2), total, odometer: km ? Number(km) : null, userId: u.id });
  return { status: 201, json: { success: true, message: "Yakıt kaydı eklendi." } };
}
export async function yakitSil(u: U, vehicleId: number, id: number) {
  const [f] = await db.select({ id: F.id }).from(F).where(and(eq(F.id, id), eq(F.vehicleId, vehicleId), eq(F.tenantId, u.tenantId)));
  if (!f) return hata("Kayıt bulunamadı.", undefined, 404);
  await db.delete(F).where(eq(F.id, id));
  return { status: 200, json: { success: true, message: "Yakıt kaydı silindi." } };
}

/* ───────── Filo ───────── */
export async function filoOzet(u: U) {
  const rows = await db.select().from(V).where(and(eq(V.tenantId, u.tenantId), isNull(V.deletedAt))).orderBy(asc(V.plateNumber));
  const today = localDate(), gun = (s: string) => Math.round((Date.parse(s) - Date.parse(today)) / 864e5);
  const s = { total: rows.length, active: rows.filter((r) => r.status === "active").length, inspection_overdue: 0, inspection_soon: 0, emission_overdue: 0, emission_soon: 0, insurance_overdue: 0, insurance_soon: 0, kasko_overdue: 0, kasko_soon: 0 };
  const upcoming: { vehicle_id: number; plate_number: string; brand: string | null; model: string | null; type: string; expiry_date: string; days_until: number }[] = [];
  for (const v of rows) for (const [t, alan] of VADE) {
    const d = v[alan];
    if (!d) continue;
    const g = gun(d);
    if (g < 0) s[`${t}_overdue`]++; else if (g <= 30) s[`${t}_soon`]++;
    if (g <= 30) upcoming.push({ vehicle_id: v.id, plate_number: v.plateNumber, brand: v.brand, model: v.model, type: t, expiry_date: d, days_until: g });
  }
  upcoming.sort((a, b) => a.days_until - b.days_until);
  return { success: true, data: { summary: s, upcoming } };
}

/** POST /api/vehicles/fleet/import — CSV: plate_number, vehicle_type zorunlu; brand, model, model_year */
export async function filoIceAktar(u: U, fd: FormData) {
  const f = fd.get("file");
  if (!isFile(f)) return hata("Dosya alanı zorunludur.", { file: ["Dosya alanı zorunludur."] });
  if (f.size > 2 * 1024 * 1024) return hata("Dosya en fazla 2 MB olabilir.", { file: ["Dosya en fazla 2 MB olabilir."] });
  const bos = (m: string) => ({ status: 200, json: { success: false, message: m, data: { created: 0, skipped: 0, errors: [m] } } });
  const satirlar = (await f.text()).replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!satirlar.length) return bos("Dosya boş.");
  const ayr = satirlar[0].includes(";") ? ";" : ",";
  const hucre = (l: string) => l.split(ayr).map((c) => c.trim().replace(/^"|"$/g, "").replace(/""/g, '"'));
  const bas = hucre(satirlar[0]).map((h) => h.toLowerCase());
  const eksik = ["plate_number", "vehicle_type"].filter((k) => !bas.includes(k));
  if (eksik.length) return bos(`Zorunlu sütun eksik: ${eksik.join(", ")}`);
  const veri = satirlar.slice(1);
  if (veri.length > 200) return bos("En fazla 200 satır içe aktarılabilir.");
  let created = 0, skipped = 0;
  const errors: string[] = [];
  for (const [i, l] of veri.entries()) {
    const c = hucre(l), g = (k: string) => c[bas.indexOf(k)] ?? "";
    const p = plaka(g("plate_number")), t = g("vehicle_type").toLowerCase(), y = g("model_year");
    if (!p) { skipped++; errors.push(`Satır ${i + 2}: plate_number boş`); continue; }
    if (t !== "private" && t !== "commercial") { skipped++; errors.push(`Satır ${i + 2}: vehicle_type geçersiz (private|commercial)`); continue; }
    const [dupe] = await db.select({ id: V.id }).from(V).where(and(eq(V.tenantId, u.tenantId), eq(V.plateNumber, p), isNull(V.deletedAt)));
    if (dupe) { skipped++; errors.push(`Satır ${i + 2}: ${p} zaten kayıtlı`); continue; }
    await db.insert(V).values({ tenantId: u.tenantId, plateNumber: p.slice(0, 16), vehicleType: t, brand: g("brand") || null, model: g("model") || null, modelYear: /^\d{4}$/.test(y) ? Number(y) : null, scanToken: randomBytes(24).toString("base64url").slice(0, 32) });
    created++;
  }
  if (created) await audit({ tenantId: u.tenantId, entityType: "vehicle", entityId: 0, action: "imported", actorUserId: u.id, meta: { created, skipped } });
  return { status: 200, json: { success: true, message: `${created} araç içe aktarıldı.`, data: { created, skipped, errors } } };
}

const trT = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : "—");
/** Filo özeti PDF'i (/admin/vehicles/fleet/export-pdf) */
export async function filoPdf(u: U) {
  const { esc, htmlToPdf, pdfBrand, pdfShell } = await import("@/lib/pdf");
  const { data } = await filoOzet(u);
  const s = data.summary, etiket: Record<string, string> = { inspection: "Muayene", emission: "Emisyon", insurance: "Sigorta", kasko: "Kasko" };
  const th = 'style="padding:4px 6px;border:1px solid #1e3a8a;background:#1e3a8a;color:#fff;text-align:left"', td = 'style="padding:4px 6px;border:1px solid #d1d5db"';
  const kutu = (a: string, b: string | number, c: string) => `<td style="border:1px solid #d1d5db;padding:6px;width:25%"><div style="font-size:9px;color:#64748b">${esc(a)}</div><div style="font-size:16px;font-weight:700">${esc(b)}</div><div style="font-size:9px;color:#64748b">${esc(c)}</div></td>`;
  const body = `<table style="width:100%;border-collapse:collapse;margin-bottom:10px"><tr>${kutu("Toplam Araç", s.total, `Aktif: ${s.active}`)}${kutu("Muayene Gecikmiş", s.inspection_overdue, `${s.inspection_soon} yaklaşan`)}${kutu("Emisyon Gecikmiş", s.emission_overdue, `${s.emission_soon} yaklaşan`)}${kutu("Sigorta Bitmiş", s.insurance_overdue, `${s.insurance_soon} yaklaşan`)}</tr></table>
<h3 style="font-size:12px;margin:8px 0 4px">Yaklaşan Vadeler (30 gün)</h3>
${data.upcoming.length ? `<table style="width:100%;border-collapse:collapse"><thead><tr><th ${th}>Plaka</th><th ${th}>Marka/Model</th><th ${th}>Konu</th><th ${th}>Bitiş</th><th ${th}>Kalan</th></tr></thead><tbody>${data.upcoming.map((x) => `<tr><td ${td}>${esc(x.plate_number)}</td><td ${td}>${esc(`${x.brand ?? ""} ${x.model ?? ""}`)}</td><td ${td}>${etiket[x.type]}</td><td ${td}>${trT(x.expiry_date)}</td><td ${td}>${x.days_until <= 0 ? "Gecikmiş" : `${x.days_until} gün`}</td></tr>`).join("")}</tbody></table>` : `<p>Yaklaşan vade yok.</p>`}`;
  const html = pdfShell({ title: "FİLO VADE ÖZETİ", docTitle: "Filo Yönetimi", brand: await pdfBrand(u.tenantId), footer: `Filo Yönetimi · ${trT(localDate())}`, body });
  return await htmlToPdf(html);
}
