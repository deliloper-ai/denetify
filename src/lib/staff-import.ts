import "server-only";
import ExcelJS from "exceljs";
import { randomBytes } from "node:crypto";
import { and, asc, eq, isNull, ne, count } from "drizzle-orm";
import { db, schema } from "@/db";
import { saveStaffUserForm } from "@/lib/user-form";

/** Orijinal /api/users/import-template ve /api/users/import (Personel İçe Aktar) */
export const IMPORT_HEADERS = [
  "Ad Soyad", "E-posta", "Telefon", "Ünvan", "Rol", "Departman", "Departman 2", "Departman 3", "Aktif mi",
  "TC Kimlik No", "Meslek / Unvan", "Bakanlık Kayıt No", "Diploma No", "Diploma Tarihi", "İşe Giriş Tarihi",
] as const;
const MAX_SATIR = 200;

type Actor = { id: number; tenantId: number; userLimit?: number; canSensitive?: boolean; canDepartments: boolean };
export type ImportResult = { dry_run: boolean; would_create?: number; created?: number; skipped: number; errors: string[] };

const norm = (s: string) => s.toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim();

async function roller(T: number) {
  return db.select({ id: schema.roles.id, name: schema.roles.name }).from(schema.roles)
    .where(and(eq(schema.roles.tenantId, T), ne(schema.roles.scope, "company"), eq(schema.roles.isActive, true))).orderBy(asc(schema.roles.name));
}
async function departmanlar(T: number) {
  const d = schema.departments;
  return db.select({ id: d.id, name: d.name }).from(d).where(and(eq(d.tenantId, T), eq(d.isActive, true), isNull(d.deletedAt))).orderBy(asc(d.name));
}

/** Şablon: başlık satırı + gizli "Listeler" sayfasından açılır listeler (Rol / Departman / Aktif mi) */
export async function importTemplate(actor: Actor): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Personeller");
  const ls = wb.addWorksheet("Listeler", { state: "veryHidden" });
  const r = await roller(actor.tenantId);
  const d = actor.canDepartments ? await departmanlar(actor.tenantId) : [];
  r.forEach((x, i) => { ls.getCell(i + 1, 1).value = x.name; });
  d.forEach((x, i) => { ls.getCell(i + 1, 2).value = x.name; });
  ls.getCell(1, 3).value = "Evet"; ls.getCell(2, 3).value = "Hayır";
  ws.columns = IMPORT_HEADERS.map((h) => ({ header: h, key: h, width: Math.max(14, h.length + 4) }));
  const bas = ws.getRow(1);
  bas.font = { bold: true };
  bas.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5E7EB" } };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  const liste = (col: number, formul: string) => {
    for (let row = 2; row <= MAX_SATIR + 1; row++)
      ws.getCell(row, col).dataValidation = { type: "list", allowBlank: true, formulae: [formul], showErrorMessage: true, errorTitle: "Geçersiz değer", error: "Lütfen listeden seçin." };
  };
  if (r.length) liste(5, `Listeler!$A$1:$A$${r.length}`);
  if (d.length) for (const c of [6, 7, 8]) liste(c, `Listeler!$B$1:$B$${d.length}`);
  liste(9, "Listeler!$C$1:$C$2");
  for (const c of [14, 15]) ws.getColumn(c).numFmt = "dd.mm.yyyy";
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const hucre = (v: ExcelJS.CellValue): string | Date => {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v;
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("").trim();
    if ("text" in v) return String(v.text).trim();
    if ("result" in v) return v.result instanceof Date ? v.result : String(v.result ?? "").trim();
    return "";
  }
  return String(v).trim();
};
const tarih = (v: string | Date): string | null => {
  if (v instanceof Date) return isNaN(+v) ? null : v.toISOString().slice(0, 10);
  if (!v) return "";
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(v);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
};

async function satirlar(file: File): Promise<{ basliklar: string[]; rows: (string | Date)[][] } | { error: string }> {
  const buf = Buffer.from(await file.arrayBuffer());
  if (/\.csv$/i.test(file.name)) {
    const text = buf.toString("utf8").replace(/^﻿/, "");
    const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
    const sep = (lines[0] ?? "").split(";").length > (lines[0] ?? "").split(",").length ? ";" : ",";
    const parse = (l: string) => {
      const out: string[] = []; let cur = "", q = false;
      for (let i = 0; i < l.length; i++) {
        const c = l[i];
        if (q) { if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
        else if (c === '"') q = true; else if (c === sep) { out.push(cur.trim()); cur = ""; } else cur += c;
      }
      out.push(cur.trim()); return out;
    };
    const [h, ...rest] = lines.map(parse);
    return { basliklar: h ?? [], rows: rest };
  }
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buf as unknown as ArrayBuffer); } catch { return { error: "Dosya okunamadı. Şablondaki .xlsx dosyasını yükleyin." }; }
  const ws = wb.worksheets.find((w) => w.state === "visible") ?? wb.worksheets[0];
  if (!ws) return { error: "Dosyada sayfa bulunamadı." };
  const basliklar: string[] = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (c, col) => { basliklar[col - 1] = String(hucre(c.value)); });
  const rows: (string | Date)[][] = [];
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    rows.push(basliklar.map((_, i) => hucre(row.getCell(i + 1).value)));
  }
  return { basliklar, rows };
}

export async function importStaff(actor: Actor, file: File, dryRun: boolean): Promise<{ success: boolean; message: string; data?: ImportResult }> {
  const T = actor.tenantId;
  const p = await satirlar(file);
  if ("error" in p) return { success: false, message: p.error };
  const idx = new Map(p.basliklar.map((h, i) => [norm(h), i]));
  if (!idx.has(norm("Ad Soyad")) || !idx.has(norm("E-posta")))
    return { success: false, message: "Şablon başlıkları bulunamadı. \"Excel Şablonu İndir\" ile güncel şablonu kullanın." };
  const al = (row: (string | Date)[], h: string) => { const i = idx.get(norm(h)); return i === undefined ? "" : row[i] ?? ""; };
  const yazi = (row: (string | Date)[], h: string) => { const v = al(row, h); return v instanceof Date ? v.toISOString().slice(0, 10) : v; };
  const dolu = p.rows.map((row, i) => ({ row, no: i + 2 })).filter(({ row }) => row.some((c) => (c instanceof Date ? true : c !== "")));
  if (dolu.length > MAX_SATIR) return { success: false, message: `En fazla ${MAX_SATIR} satır içe aktarılabilir.` };
  if (!dolu.length) return { success: false, message: "Dosyada içe aktarılacak satır yok." };

  const rolMap = new Map((await roller(T)).map((r) => [norm(r.name), r.id]));
  const depMap = new Map((await departmanlar(T)).map((d) => [norm(d.name), d.id]));
  let aktifKalan = Infinity;
  if (actor.userLimit) {
    const [{ n }] = await db.select({ n: count() }).from(schema.users)
      .where(and(eq(schema.users.tenantId, T), eq(schema.users.kind, "staff"), eq(schema.users.isActive, true), isNull(schema.users.deletedAt)));
    aktifKalan = actor.userLimit - n;
  }
  const errors: string[] = [];
  const gorulen = new Set<string>();
  let ok = 0, skipped = 0;
  for (const { row, no } of dolu) {
    const hata = (m: string) => { errors.push(`Satır ${no}: ${m}`); skipped++; };
    const name = String(yazi(row, "Ad Soyad")), email = String(yazi(row, "E-posta")).toLowerCase();
    if (!name) { hata("Ad Soyad zorunludur."); continue; }
    if (!email) { hata("E-posta zorunludur."); continue; }
    if (gorulen.has(email)) { hata(`'${email}' dosyada birden fazla kez geçiyor.`); continue; }
    gorulen.add(email);
    const rolAd = String(yazi(row, "Rol"));
    if (!rolAd) { hata("Rol zorunludur."); continue; }
    const roleId = rolMap.get(norm(rolAd));
    if (!roleId) { hata(`'${rolAd}' rolü bulunamadı veya atama yetkiniz yok.`); continue; }
    const depAdlar = ["Departman", "Departman 2", "Departman 3"].map((h) => String(yazi(row, h))).filter(Boolean);
    if (depAdlar.length && !actor.canDepartments) { hata("Departman atamak için departman görme yetkiniz gerekir."); continue; }
    const depIds: number[] = []; let depHata = "";
    for (const a of depAdlar) { const id = depMap.get(norm(a)); if (!id) { depHata = `'${a}' departmanı bulunamadı.`; break; } if (!depIds.includes(id)) depIds.push(id); }
    if (depHata) { hata(depHata); continue; }
    const aktifRaw = norm(String(yazi(row, "Aktif mi")));
    if (aktifRaw && !["evet", "hayır", "hayir"].includes(aktifRaw)) { hata("Aktif mi alanı Evet ya da Hayır olmalıdır."); continue; }
    const aktif = aktifRaw === "" || aktifRaw === "evet";
    const dDate = tarih(al(row, "Diploma Tarihi")), hDate = tarih(al(row, "İşe Giriş Tarihi"));
    if (dDate === null) { hata("Diploma Tarihi geçersiz."); continue; }
    if (hDate === null) { hata("İşe Giriş Tarihi geçersiz."); continue; }
    if (aktif && aktifKalan <= 0) { hata("Paket personel limitine ulaşıldı."); continue; }

    const fd = new FormData();
    fd.set("name", name); fd.set("phone", String(yazi(row, "Telefon"))); fd.set("is_active", aktif ? "1" : "0");
    fd.set("emails[0][email]", email); fd.set("emails[0][type]", "primary"); fd.set("emails[0][is_primary]", "1");
    fd.set("role_id", String(roleId));
    depIds.forEach((id, i) => fd.set(`department_ids[${i}]`, String(id)));
    const meslek = String(yazi(row, "Meslek / Unvan")) || String(yazi(row, "Ünvan"));
    fd.set("data_json[occupation]", meslek);
    fd.set("data_json[tc_number]", String(yazi(row, "TC Kimlik No")));
    fd.set("data_json[diploma_number]", String(yazi(row, "Diploma No")));
    fd.set("data_json[diploma_date]", dDate);
    fd.set("registration_number", String(yazi(row, "Bakanlık Kayıt No")));
    fd.set("hire_date", hDate);
    if (!dryRun) { const pw = randomBytes(18).toString("base64url") + "aA1!"; fd.set("password", pw); fd.set("password_confirmation", pw); }
    const r = await saveStaffUserForm({ id: actor.id, tenantId: T, userLimit: actor.userLimit, canSensitive: actor.canSensitive }, null, fd, { dryRun });
    if (!r.success) { hata(Object.values(r.errors ?? {}).flat()[0] ?? r.message ?? "Kaydedilemedi."); continue; }
    ok++;
    if (aktif) aktifKalan--;
  }
  if (dryRun) return { success: true, message: "Önizleme hazır.", data: { dry_run: true, would_create: ok, skipped, errors } };
  return { success: true, message: `${ok} personel içe aktarıldı.`, data: { dry_run: false, created: ok, skipped, errors } };
}
