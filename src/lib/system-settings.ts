import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { DEFAULT_PROFILE, getSetting, setSetting, type CompanyProfile } from "@/lib/settings";
import { paletGetir } from "@/lib/takvim";
import { storeFile } from "@/lib/storage";
import { BAYRAM_YILLARI, dinTatilleri } from "@/lib/tatiller";

/* Orijinal /admin/settings → settingsPageGovde().allSettings: grup → [{ name, type, value, group, order }]. Değerler hep metin. */
export type AyarTur = "text" | "number" | "boolean" | "textarea" | "email" | "url" | "time" | "html" | "image";
export type Ayar = { id: number; name: string; type: AyarTur; value: string | null; group: string; order: number; hide: false; preview_url?: string | null };

const RELIGIOUS = BAYRAM_YILLARI.flatMap((y) => dinTatilleri(y)
  .map((t) => `${t.tarih}${t.yarim ? " yarım" : ""} # otomatik: ${t.ad}`)).join("\n");

const WH: [string, string, string, string][] = [["monday", "08:00", "18:00", "0"], ["tuesday", "08:00", "18:00", "0"], ["wednesday", "08:00", "18:00", "0"], ["thursday", "08:00", "18:00", "0"],
  ["friday", "08:00", "18:00", "0"], ["saturday", "09:00", "13:00", "0"], ["sunday", "09:00", "18:00", "1"]];

/** [ad, tür, grup, sıra, varsayılan] — sıra ve varsayılanlar orijinal kurulumla aynı */
export const AYARLAR: [string, AyarTur, string, number, string | null][] = [
  ["company_name", "text", "company", 1, ""], ["company_full_name", "text", "company", 2, ""], ["company_address", "textarea", "company", 3, ""],
  ["company_phone", "text", "company", 4, ""], ["company_email", "email", "company", 5, ""], ["company_website", "url", "company", 6, null],
  ["company_tax_office", "text", "company", 7, ""], ["company_tax_number", "text", "company", 8, ""],
  ["company_logo", "image", "logo", 1, ""], ["turkak_logo", "image", "logo", 2, ""], ["turkak_status", "boolean", "logo", 3, "0"],
  ["headquarters_province", "text", "headquarters", 100, ""], ["headquarters_district", "text", "headquarters", 101, ""],
  ...WH.flatMap(([d, s, e, c], i) => [[`working_hours_${d}_start`, "time", "working_hours", i * 3, s], [`working_hours_${d}_end`, "time", "working_hours", i * 3 + 1, e], [`working_hours_${d}_closed`, "boolean", "working_hours", i * 3 + 2, c]] as [string, AyarTur, string, number, string][]),
  ["device_notify_inapp_enabled", "boolean", "device_notifications", 301, "1"], ["device_notify_email_enabled", "boolean", "device_notifications", 302, "1"],
  ["device_notify_to_assigned", "boolean", "device_notifications", 303, "1"], ["device_notify_to_managers", "boolean", "device_notifications", 304, "1"],
  ["device_notify_include_overdue", "boolean", "device_notifications", 305, "1"], ["device_notify_window_days", "number", "device_notifications", 306, "30"],
  ["device_notify_window_calibration", "number", "device_notifications", 307, "60"], ["device_notify_repeat_days", "number", "device_notifications", 307, "30"],
  ["device_notify_window_verification", "number", "device_notifications", 308, "30"], ["device_notify_window_maintenance", "number", "device_notifications", 309, "15"],
  ["device_notify_thresholds", "text", "device_notifications", 310, "1,7,15,30"],
  ["vehicle_notify_inapp_enabled", "boolean", "vehicle_notifications", 401, "1"], ["vehicle_notify_email_enabled", "boolean", "vehicle_notifications", 402, "1"],
  ["vehicle_notify_to_assigned", "boolean", "vehicle_notifications", 403, "1"], ["vehicle_notify_to_managers", "boolean", "vehicle_notifications", 404, "1"],
  ["vehicle_notify_include_overdue", "boolean", "vehicle_notifications", 405, "1"], ["vehicle_notify_window_days", "number", "vehicle_notifications", 406, "30"],
  ["vehicle_notify_window_inspection", "number", "vehicle_notifications", 407, "45"], ["vehicle_notify_repeat_days", "number", "vehicle_notifications", 407, "30"],
  ["vehicle_notify_window_emission", "number", "vehicle_notifications", 408, "15"], ["vehicle_notify_window_insurance", "number", "vehicle_notifications", 409, "30"],
  ["vehicle_notify_window_kasko", "number", "vehicle_notifications", 410, "30"], ["vehicle_notify_thresholds", "text", "vehicle_notifications", 411, "1,7,15,30"],
  ["reminder_email_enabled", "boolean", "reminders", 451, "1"], ["reminder_inapp_enabled", "boolean", "reminders", 452, "1"],
  ["reminder_include_overdue", "boolean", "reminders", 453, "1"], ["reminder_repeat_days", "number", "reminders", 454, "7"],
  ["takvim_varsayilan_katmanlar", "text", "reminders", 455, "tatiller,izinler,is_emirleri,etkinlikler,offer_renewal,offer_decision,work_order_due,next_inspection,report_pending"],
  ["takvim_renk_etiketleri", "textarea", "reminders", 456, null],
  ["reminder_offer_renewal_enabled", "boolean", "reminders", 461, "1"], ["reminder_offer_renewal_thresholds", "text", "reminders", 462, "7,15,30,60"],
  ["reminder_offer_decision_enabled", "boolean", "reminders", 463, "1"], ["reminder_offer_decision_thresholds", "text", "reminders", 464, "1,3,7"],
  ["reminder_work_order_due_enabled", "boolean", "reminders", 465, "1"], ["reminder_work_order_due_thresholds", "text", "reminders", 466, "1,3"],
  ["reminder_next_inspection_enabled", "boolean", "reminders", 467, "1"], ["reminder_next_inspection_thresholds", "text", "reminders", 468, "15,30,45"],
  ["reminder_report_pending_enabled", "boolean", "reminders", 469, "1"], ["reminder_report_pending_thresholds", "text", "reminders", 470, "1,3,7"],
  ["offline_autofill_enabled", "boolean", "offline_autofill", 501, "1"],
  ["field_survey_doc_no", "text", "field_survey", 1, ""], ["field_survey_doc_published", "text", "field_survey", 2, ""], ["field_survey_doc_rev_no", "text", "field_survey", 3, "0"],
  ["field_survey_doc_rev_date", "text", "field_survey", 4, ""], ["field_survey_title", "text", "field_survey", 5, "SAHA GÖREV FORMU"],
  ["field_survey_subtitle", "text", "field_survey", 6, "KEŞİF VE TESPİT TUTANAĞI"],
  ["field_survey_accept_text", "textarea", "field_survey", 7, "Yukarıda belirtilen tarihte iş yerimizde saha keşfi yapılmış; tespit edilen ekipman, talep edilen muayene ve hizmetler tarafımca kontrol edilerek doğruluğu kabul edilmiştir. Keşif sonrasında ekipman sayısı, türü veya çalışma koşullarında değişiklik olması hâlinde durumu yazılı olarak bildireceğimi kabul ve beyan ederim."],
  ["field_survey_declaration", "textarea", "field_survey", 8, "Bu form, yukarıda bilgileri verilen firmada belirtilen tarihte %FIRMA% tarafından yerinde yapılan saha keşfi sırasında düzenlenmiştir. Formda yer alan tespitler keşif anındaki mevcut durumu yansıtır; fiyatlandırma ve iş planlaması bu tespitler esas alınarak yapılacaktır. Keşif sırasında firmanın İş Sağlığı ve Güvenliği kurallarına uyulmuş olup, görevli personelimiz işe uygun kişisel koruyucu donanıma sahiptir. Bu form bir teklif ve sözleşme yerine geçmez."],
  ["field_survey_blank_rows", "number", "field_survey", 9, "6"],
  ["work_order_email_template", "html", "email", 1, null], ["work_order_email_sutunlar", "text", "email", 2, null], ["work_order_email_tablo_basligi", "text", "email", 3, null],
  ["leave_religious_holidays", "textarea", "leave", 1, RELIGIOUS],
  ["security_2fa_required_staff", "boolean", "security", 1, "0"], ["security_2fa_required_company", "boolean", "security", 2, "0"],
  ["rapor_ikinci_onay_zorunlu", "boolean", "report_approval", 1, "0"], ["rapor_revizyon_etiketi", "boolean", "report_approval", 2, "1"],
];
const TANIM = new Map(AYARLAR.map(([n, t, g, o, v], i) => [n, { id: i + 1, n, t, g, o, v }]));

/** firma künyesi ayarları ortak company_profile kaydında tutulur (PDF'ler oradan okur) */
const PROFIL: Record<string, keyof CompanyProfile> = {
  company_name: "name", company_full_name: "title", company_address: "address", company_phone: "phone", company_email: "email",
  company_website: "web", company_tax_office: "taxOffice", company_tax_number: "taxNumber",
};
const PALET = "takvim.renk_paleti";
const anahtar = (n: string) => `ayar.${n}`;

export async function ayarDegerleri(tenantId: number): Promise<Record<string, string | null>> {
  const rows = await db.select({ k: schema.settings.key, v: schema.settings.value }).from(schema.settings)
    .where(and(eq(schema.settings.tenantId, tenantId), inArray(schema.settings.key, AYARLAR.map(([n]) => anahtar(n)))));
  const kayit = new Map(rows.map((r) => [r.k.slice(5), r.v]));
  const profil = await getSetting(tenantId, "company_profile", DEFAULT_PROFILE);
  const out: Record<string, string | null> = {};
  for (const [n, , , , v] of AYARLAR) {
    if (n in PROFIL) out[n] = String(profil[PROFIL[n]] ?? "") || (n === "company_website" ? null : "");
    else if (kayit.has(n)) { const x = kayit.get(n); out[n] = x == null ? null : String(x); }
    else out[n] = v;
  }
  if (profil.logoFileId) out.company_logo = `file:${profil.logoFileId}`;
  out.takvim_renk_etiketleri = JSON.stringify(await paletGetir(tenantId));
  return out;
}

export async function ayarlarHepsi(tenantId: number): Promise<Record<string, Ayar[]>> {
  const d = await ayarDegerleri(tenantId);
  const g: Record<string, Ayar[]> = {};
  for (const [n, t, grp, o] of AYARLAR) {
    const a: Ayar = { id: TANIM.get(n)!.id, name: n, type: t, value: d[n], group: grp, order: o, hide: false };
    if (t === "image") { const id = /^file:(\d+)$/.exec(d[n] ?? "")?.[1]; a.preview_url = id ? `/files/${id}?inline=1` : null; }
    (g[grp] ??= []).push(a);
  }
  for (const l of Object.values(g)) l.sort((a, b) => a.order - b.order || a.id - b.id);
  return Object.fromEntries(Object.keys(g).sort().map((k) => [k, g[k]]));
}

/** Tek bir ayarın metin değeri (diğer modüller için) */
export async function ayar(tenantId: number, name: string): Promise<string> {
  return (await ayarDegerleri(tenantId))[name] ?? "";
}

type Kullanici = { id: number; tenantId: number; can: (p: string) => boolean };
const HATA = (e: Record<string, string[]>) => ({ ok: false as const, status: 422, message: Object.values(e)[0][0], errors: e });

/** POST /api/settings/bulk — { settings: [{ name, value }] } */
export async function ayarlarKaydet(u: Kullanici, liste: unknown) {
  if (!u.can("settings.bulk_update") && !u.can("settings.update")) return { ok: false as const, status: 403, message: "Bu işlem için yetkiniz yok." };
  if (!Array.isArray(liste) || !liste.length) return HATA({ settings: ["Güncellenecek ayar bulunamadı."] });
  const errors: Record<string, string[]> = {};
  const temiz: { name: string; value: string }[] = [];
  liste.forEach((x: { name?: unknown; value?: unknown }, i) => {
    const name = String(x?.name ?? ""), t = TANIM.get(name);
    if (!t || t.t === "image") { errors[`settings.${i}.name`] = ["Seçilen ayar geçersiz."]; return; }
    const v = x?.value == null ? "" : String(x.value);
    const e = (m: string) => { errors[`settings.${i}.value`] = [m]; };
    if (v.length > (t.t === "html" || t.t === "textarea" ? 65000 : 1000)) return e("Değer çok uzun.");
    if (t.t === "boolean" && !["0", "1", ""].includes(v)) return e("Değer açık ya da kapalı olmalıdır.");
    if (t.t === "number" && v !== "" && !/^-?\d+$/.test(v.trim())) return e("Değer sayı olmalıdır.");
    if (t.t === "number" && v !== "") {
      const n = Number(v); const [mn, mx] = name === "field_survey_blank_rows" ? [0, 20] : t.g === "offline_autofill" ? [1, 20000] : [0, 365];
      if (n < mn || n > mx) return e(`Değer ${mn} ile ${mx} arasında olmalıdır.`);
    }
    if (t.t === "time" && v !== "" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return e("Saat SS:DD biçiminde olmalıdır.");
    if (t.t === "email" && v !== "" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return e("Geçerli bir e-posta adresi girin.");
    if (t.t === "url" && v !== "" && !/^https?:\/\/\S+$/i.test(v)) return e("Geçerli bir web adresi girin (https:// ile).");
    if (/_thresholds$/.test(name) && v.trim() !== "" && !/^\s*\d+(\s*,\s*\d+)*\s*$/.test(v)) return e("Basamaklar virgülle ayrılmış gün sayıları olmalıdır (örn. 1,7,15,30).");
    if (name === "takvim_renk_etiketleri") {
      let d: unknown; try { d = JSON.parse(v || "[]"); } catch { return e("Renk etiketleri okunamadı."); }
      if (!Array.isArray(d) || d.length > 12) return e("En çok 12 renk eklenebilir.");
      if (d.some((r) => !String(r?.ad ?? "").trim())) return e("Renk etiketlerinde boş ad var.");
      if (d.some((r) => !/^#[0-9a-f]{6}$/i.test(String(r?.renk ?? "")))) return e("Renk #RRGGBB biçiminde olmalıdır.");
    }
    temiz.push({ name, value: v });
  });
  if (Object.keys(errors).length) return HATA(errors);

  const once = await ayarDegerleri(u.tenantId);
  const profil = await getSetting(u.tenantId, "company_profile", DEFAULT_PROFILE);
  let profilDegisti = false;
  for (const { name, value } of temiz) {
    if (name in PROFIL) { (profil as Record<string, unknown>)[PROFIL[name]] = value; profilDegisti = true; continue; }
    if (name === "takvim_renk_etiketleri") {
      const l = (JSON.parse(value || "[]") as { anahtar?: string; ad: string; renk: string }[]).map((r) => ({ anahtar: String(r.anahtar || ""), ad: r.ad.trim().slice(0, 30), renk: r.renk.toLowerCase() }));
      await setSetting(u.tenantId, PALET, l, u.id); continue;
    }
    await setSetting(u.tenantId, anahtar(name), value, u.id);
  }
  if (profilDegisti) await setSetting(u.tenantId, "company_profile", profil, u.id);
  for (const { name, value } of temiz) {
    if ((once[name] ?? "") === value) continue;
    await audit({ tenantId: u.tenantId, entityType: "setting", entityId: TANIM.get(name)!.id, action: `setting.${name}`, actorUserId: u.id, before: { value: once[name] }, after: { value } });
  }
  return { ok: true as const, message: "Ayarlar başarıyla güncellendi.", data: temiz };
}

/** POST /api/settings (multipart: name, file) — logo yükleme */
export async function ayarDosya(u: Kullanici, name: string, file: File | null) {
  if (!u.can("settings.update")) return { ok: false as const, status: 403, message: "Bu işlem için yetkiniz yok." };
  const t = TANIM.get(name);
  if (!t || t.t !== "image") return HATA({ name: ["Seçilen ayar geçersiz."] });
  if (!file || !file.size) return HATA({ file: ["Dosya seçin."] });
  if (!["image/jpeg", "image/png", "image/jpg", "image/webp"].includes(file.type)) return HATA({ file: ["Dosya JPG, PNG veya WebP olmalıdır."] });
  if (file.size > 5 * 1024 * 1024) return HATA({ file: ["Dosya boyutu 5 MB'ı geçemez."] });
  const row = await storeFile({ tenantId: u.tenantId, file, ownerType: "setting", category: "logo", uploadedBy: u.id, isPublic: true });
  if (name === "company_logo") {
    const profil = await getSetting(u.tenantId, "company_profile", DEFAULT_PROFILE);
    await setSetting(u.tenantId, "company_profile", { ...profil, logoFileId: row.id }, u.id);
  } else await setSetting(u.tenantId, anahtar(name), `file:${row.id}`, u.id);
  await audit({ tenantId: u.tenantId, entityType: "setting", entityId: t.id, action: `setting.${name}`, actorUserId: u.id, after: { file: row.id } });
  return { ok: true as const, message: "Ayar güncellendi.", data: { name, value: `file:${row.id}`, preview_url: `/files/${row.id}?inline=1` } };
}

/* ── Yakıt merkezi (/api/fuel-settings) ── */
const YAKIT_VARSAYILAN: Record<string, number> = { diesel: 85.7, gasoline: 74.7, lpg: 45.9, electric: 5.5, other: 0 };
export async function yakitAyari(tenantId: number) {
  const d = await ayarDegerleri(tenantId);
  const prices = Object.fromEntries(Object.entries(YAKIT_VARSAYILAN).map(([k, p]) => [k, { price: p, source: "default", district: null }]));
  return { province: d.headquarters_province || "", district: d.headquarters_district || "", prices };
}
export async function yakitKaydet(u: Kullanici, b: { province?: unknown; district?: unknown }, iller: Record<string, string[]>) {
  if (!u.can("settings.update")) return { ok: false as const, status: 403, message: "Bu işlem için yetkiniz yok." };
  const il = String(b?.province ?? "").trim(), ilce = String(b?.district ?? "").trim();
  if (!il) return HATA({ province: ["İl alanı zorunludur."] });
  if (!iller[il]) return HATA({ province: ["Seçilen il geçersiz."] });
  if (ilce && !iller[il].includes(ilce)) return HATA({ district: ["Seçilen ilçe geçersiz."] });
  await setSetting(u.tenantId, anahtar("headquarters_province"), il, u.id);
  await setSetting(u.tenantId, anahtar("headquarters_district"), ilce, u.id);
  return { ok: true as const, message: "Fiyat ayarları güncellendi", data: await yakitAyari(u.tenantId) };
}
