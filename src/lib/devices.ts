import "server-only";
import { nit } from "@/lib/nitelik";
import { and, asc, count, desc, eq, gte, ilike, inArray, isNotNull, isNull, lt, lte, or, sql, type SQL } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { addPeriod, type PeriodUnit } from "@/lib/periods";
import { isFile, storeFile } from "@/lib/storage";
import { localDate } from "@/lib/utils";

/* Orijinal /api/devices, /api/device-maintenance-records ve /api/devices/fleet/* sözleşmesi.
   Veritabanı değerleri orijinal API değerlerine eşlenir:
   status passive↔inactive, usage verification↔intermediate_verification, assignment public↔none, birim day↔days. */

type U = { id: number; tenantId: number; can: (k: string) => boolean };
const D = schema.devices, A = schema.deviceAssignees, E = schema.deviceEvents;
export const TIPLER = ["maintenance", "verification", "calibration"] as const;
export type Tip = (typeof TIPLER)[number];
const CAP = { maintenance: "Maintenance", verification: "Verification", calibration: "Calibration" } as const;
export const TIP_ETIKET: Record<Tip, string> = { maintenance: "Bakım", verification: "Ara Doğrulama", calibration: "Kalibrasyon" };

const STATUS_API = { active: "active", passive: "inactive", maintenance: "maintenance" } as const;
const STATUS_DB = { active: "active", inactive: "passive", maintenance: "maintenance" } as const;
const USAGE_API = { field: "field", verification: "intermediate_verification" } as const;
const USAGE_DB = { field: "field", intermediate_verification: "verification" } as const;
const ASSIGN_API = { public: "none", department: "department", user: "user" } as const;
const ASSIGN_DB = { none: "public", department: "department", user: "user" } as const;
const UNIT_API = { day: "days", week: "weeks", month: "months", year: "years" } as const;
const UNIT_DB = { days: "day", weeks: "week", months: "month", years: "year" } as const;
/** Orijinal kayıt sonucu: suitable | minor | unsuitable (eski pass/fail kayıtları eşlenir) */
const SONUC = (r: string | null) => (r === "fail" ? "unsuitable" : r === "pass" || !r ? "suitable" : r);

type Cihaz = typeof D.$inferSelect;
export type Program = { id: Tip; type: Tip; is_active: boolean; period_value: number | null; period_unit: string | null; last_date: string | null; next_date: string | null };
export function programlar(d: Cihaz): Program[] {
  return TIPLER.filter((t) => d[`has${CAP[t]}`]).map((t) => {
    const u = d[`${t}PeriodUnit`];
    return { id: t, type: t, is_active: true, period_value: d[`${t}PeriodValue`], period_unit: u ? UNIT_API[u] : null, last_date: d[`last${CAP[t]}Date`], next_date: d[`next${CAP[t]}Date`] };
  });
}

async function atananlar(ids: number[]) {
  if (!ids.length) return new Map<number, { deps: { id: number; name: string }[]; users: { id: number; name: string }[] }>();
  const rows = await db.select({ deviceId: A.deviceId, depId: A.departmentId, depName: schema.departments.name, userId: A.userId, userName: schema.users.name }).from(A)
    .leftJoin(schema.departments, eq(schema.departments.id, A.departmentId)).leftJoin(schema.users, eq(schema.users.id, A.userId)).where(inArray(A.deviceId, ids));
  const m = new Map<number, { deps: { id: number; name: string }[]; users: { id: number; name: string }[] }>();
  for (const r of rows) {
    const x = m.get(r.deviceId) ?? { deps: [], users: [] };
    if (r.depId && r.depName) x.deps.push({ id: r.depId, name: r.depName });
    if (r.userId && r.userName) x.users.push({ id: r.userId, name: r.userName });
    m.set(r.deviceId, x);
  }
  return m;
}

const vKriter = (d: Cihaz) => {
  const points = (d.verificationPoints ?? "").split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
  const qg = d.verificationQuestions ?? [];
  if (d.verificationAcceptance == null && !d.verificationUnit && !points.length && !qg.length) return null;
  return { acceptance: d.verificationAcceptance != null ? Number(d.verificationAcceptance) : null, unit: d.verificationUnit ?? "", points, question_groups: qg };
};

/** Cihazın orijinal JSON biçimi */
export function cihazJson(d: Cihaz, a?: { deps: { id: number; name: string }[]; users: { id: number; name: string }[] }) {
  const deps = a?.deps ?? [], users = a?.users ?? [];
  const per = (t: Tip) => {
    const v = d[`${t}PeriodValue`], u = d[`${t}PeriodUnit`];
    return v && u ? (u === "day" ? v : u === "week" ? v * 7 : u === "month" ? v * 30 : v * 365) : null;
  };
  return {
    id: d.id, name: d.name, upload_status: "ready", file_name: null, file_type: null, file_size: null,
    manufacturer: d.manufacturer, model: d.model, serial_number: d.serialNumber,
    usage_type: USAGE_API[d.usageType], assignment_type: ASSIGN_API[d.assignmentType], status: STATUS_API[d.status],
    assigned_department_id: deps.map((x) => x.id), assigned_user_id: users.map((x) => x.id),
    photo_url: d.photoFileId ? `/files/${d.photoFileId}?inline=1` : null, schedules: programlar(d),
    has_maintenance_period: d.hasMaintenance, has_verification_period: d.hasVerification, has_calibration_period: d.hasCalibration,
    maintenance_period_days: per("maintenance"), verification_period_days: per("verification"), calibration_period_days: per("calibration"),
    last_maintenance_date: d.lastMaintenanceDate, last_verification_date: d.lastVerificationDate, last_calibration_date: d.lastCalibrationDate,
    notes: d.notes, verification_criteria: vKriter(d), scan_token: d.scanToken,
    created_at: d.createdAt, updated_at: d.updatedAt, assigned_departments: deps, assigned_users: users,
  };
}
export type CihazJson = ReturnType<typeof cihazJson>;

export async function cihazGetir(u: U, id: number) {
  const [d] = await db.select().from(D).where(and(eq(D.id, id), eq(D.tenantId, u.tenantId), isNull(D.deletedAt)));
  if (!d) return null;
  return cihazJson(d, (await atananlar([d.id])).get(d.id));
}
export async function cihazSatiri(u: U, id: number) {
  const [d] = await db.select().from(D).where(and(eq(D.id, id), eq(D.tenantId, u.tenantId), isNull(D.deletedAt)));
  return d ?? null;
}

/** GET /api/devices — DataTables biçimi (start, length, draw + sütun süzgeçleri) */
export async function cihazListe(u: U, q: Record<string, string>) {
  const start = Math.max(0, Number(q.start) || 0), length = Math.min(100, Math.max(1, Number(q.length ?? q.per_page) || 25));
  const today = localDate();
  const taban = and(eq(D.tenantId, u.tenantId), isNull(D.deletedAt));
  const k: (SQL | undefined)[] = [taban];
  const like = (s: string) => `%${s.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
  if (q.device_info) k.push(or(ilike(D.name, like(q.device_info)), ilike(D.manufacturer, like(q.device_info)), ilike(D.model, like(q.device_info))));
  if (q.serial_number) k.push(ilike(D.serialNumber, like(q.serial_number)));
  // rapor formu cihaz seçicisi: ?ids=1,2 / ?search=
  if (q.ids) k.push(inArray(D.id, q.ids.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).concat(0)));
  if (q.search) k.push(or(ilike(D.name, like(q.search)), ilike(D.serialNumber, like(q.search)), ilike(D.model, like(q.search)), ilike(D.manufacturer, like(q.search))));
  if (q.usage_type in USAGE_DB) k.push(eq(D.usageType, USAGE_DB[q.usage_type as keyof typeof USAGE_DB]));
  if (q.status in STATUS_DB) k.push(eq(D.status, STATUS_DB[q.status as keyof typeof STATUS_DB]));
  for (const t of TIPLER) {
    const v = q[`${t}_state`], has = D[`has${CAP[t]}`], next = D[`next${CAP[t]}Date`];
    if (v === "due") k.push(and(eq(has, true), lt(next, today)));
    else if (v === "planned") k.push(and(eq(has, true), or(isNull(next), gte(next, today))));
    else if (v === "none") k.push(eq(has, false));
  }
  const [[{ total }], [{ filtered }]] = await Promise.all([db.select({ total: count() }).from(D).where(taban), db.select({ filtered: count() }).from(D).where(and(...k))]);
  const rows = await db.select().from(D).where(and(...k)).orderBy(desc(D.id)).limit(length).offset(start);
  const a = await atananlar(rows.map((r) => r.id));
  return { data: rows.map((r) => cihazJson(r, a.get(r.id))), recordsTotal: Number(total), recordsFiltered: Number(filtered), draw: Number(q.draw) || 1 };
}

const hata = (message: string, errors?: Record<string, string[]>, status = 422) => ({ status, json: { success: false, message, ...(errors ? { errors } : {}) } });
const str = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" ? v.trim() : ""; };
const idList = (fd: FormData, k: string) => { try { const v = JSON.parse(str(fd, k) || "[]"); return Array.isArray(v) ? v.map(Number).filter((n) => Number.isInteger(n) && n > 0) : []; } catch { return []; } };
const tarihMi = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));

/** POST /api/devices (yeni) ve POST /api/devices/{id} (_method=POST, güncelleme) — multipart */
export async function cihazKaydet(u: U, id: number | null, fd: FormData) {
  const e: Record<string, string[]> = {};
  const name = str(fd, "name");
  if (!name) e.name = ["Cihaz adı alanı zorunludur."];
  else if (name.length > 255) e.name = ["Cihaz adı en fazla 255 karakter olabilir."];
  const usage = str(fd, "usage_type") || "field";
  if (!(usage in USAGE_DB)) e.usage_type = ["Geçerli bir kullanım tipi seçiniz."];
  const status = str(fd, "status") || "active";
  if (!(status in STATUS_DB)) e.status = ["Geçerli bir durum seçiniz."];
  const assign = str(fd, "assignment_type") || "none";
  if (!(assign in ASSIGN_DB)) e.assignment_type = ["Geçerli bir zimmet türü seçiniz."];
  const deps = idList(fd, "assigned_department_id"), users = idList(fd, "assigned_user_id");
  if (assign === "department" && !deps.length) e.assigned_department_id = ["En az bir departman seçiniz."];
  if (assign === "user" && !users.length) e.assigned_user_id = ["En az bir personel seçiniz."];
  const today = localDate();
  const per: Record<string, unknown> = {};
  for (const t of TIPLER) {
    const on = fd.get(`has_${t}_period`) != null && fd.get(`has_${t}_period`) !== "0";
    const val = Number(str(fd, `${t}_period_value`)), unit = str(fd, `${t}_period_unit`) || "days", last = str(fd, `last_${t}_date`);
    if (on) {
      if (!val || !Number.isInteger(val) || val < 1 || val > 36500) e[`${t}_period_value`] = [`${TIP_ETIKET[t]} periyodu 1 ile 36500 arasında olmalıdır.`];
      if (!(unit in UNIT_DB)) e[`${t}_period_unit`] = ["Geçerli bir periyot birimi seçiniz."];
      if (last && (!tarihMi(last) || last > today)) e[`last_${t}_date`] = ["Son işlem tarihi bugünden ileri olamaz."];
    }
    const u2 = UNIT_DB[unit as keyof typeof UNIT_DB] as PeriodUnit | undefined;
    per[`has${CAP[t]}`] = on;
    per[`${t}PeriodValue`] = on ? val || null : null;
    per[`${t}PeriodUnit`] = on && u2 ? u2 : null;
    per[`last${CAP[t]}Date`] = on && last && tarihMi(last) ? last : null;
    per[`next${CAP[t]}Date`] = on && last && tarihMi(last) && val && u2 ? addPeriod(last, val, u2) : null;
  }
  const accRaw = str(fd, "verification_acceptance").replace(",", ".");
  if (accRaw && (isNaN(Number(accRaw)) || Number(accRaw) < 0)) e.verification_acceptance = ["Kabul kriteri sıfır veya pozitif bir sayı olmalıdır."];
  let qg: { title: string; questions: string[] }[] = [];
  try { const v = JSON.parse(str(fd, "verification_question_groups") || "[]"); if (Array.isArray(v)) qg = v.map((g) => ({ title: String(g?.title ?? "").slice(0, 200), questions: Array.isArray(g?.questions) ? g.questions.map(String).filter(Boolean).slice(0, 100) : [] })); } catch { /* boş */ }
  const photo = fd.get("photo");
  if (isFile(photo) && !/^image\/(jpeg|png|webp)$/.test(photo.type)) e.photo = ["Fotoğraf JPG, PNG veya WEBP olmalıdır."];
  if (isFile(photo) && photo.size > 5 * 1024 * 1024) e.photo = ["Fotoğraf en fazla 5 MB olabilir."];
  if (Object.keys(e).length) return hata(Object.values(e)[0][0], e);

  const T = u.tenantId;
  let photoFileId: number | undefined;
  if (isFile(photo)) photoFileId = (await storeFile({ tenantId: T, file: photo, ownerType: "device", category: "image", uploadedBy: u.id })).id;
  const values = {
    name, usageType: USAGE_DB[usage as keyof typeof USAGE_DB], status: STATUS_DB[status as keyof typeof STATUS_DB], assignmentType: ASSIGN_DB[assign as keyof typeof ASSIGN_DB],
    manufacturer: str(fd, "manufacturer") || null, model: str(fd, "model") || null, serialNumber: str(fd, "serial_number") || null, notes: str(fd, "notes") || null,
    verificationAcceptance: accRaw ? String(Number(accRaw)) : null, verificationUnit: str(fd, "verification_unit") || null, verificationPoints: str(fd, "verification_points") || null,
    verificationQuestions: qg, ...per, ...(photoFileId ? { photoFileId } : {}),
  } as Partial<Cihaz> & { name: string };
  let did: number;
  if (id) {
    const once = await cihazSatiri(u, id);
    if (!once) return hata("Cihaz bulunamadı.", undefined, 404);
    // Son işlem tarihi boş gönderilirse kayıtlardan gelen mevcut tarih korunur
    for (const t of TIPLER) if (values[`has${CAP[t]}`] && !values[`last${CAP[t]}Date`] && once[`last${CAP[t]}Date`]) {
      const last = once[`last${CAP[t]}Date`]!, v = values[`${t}PeriodValue`], un = values[`${t}PeriodUnit`];
      values[`last${CAP[t]}Date`] = last; values[`next${CAP[t]}Date`] = v && un ? addPeriod(last, v, un) : null;
    }
    await db.update(D).set(values).where(eq(D.id, id));
    await audit({ tenantId: T, entityType: "device", entityId: id, action: "updated", actorUserId: u.id });
    did = id;
  } else {
    const [r] = await db.insert(D).values({ ...values, tenantId: T, scanToken: randomBytes(24).toString("base64url").slice(0, 32) }).returning({ id: D.id });
    did = r.id;
    await audit({ tenantId: T, entityType: "device", entityId: did, action: "created", actorUserId: u.id });
  }
  await db.delete(A).where(eq(A.deviceId, did));
  const rows = assign === "department" ? deps.map((departmentId) => ({ deviceId: did, departmentId })) : assign === "user" ? users.map((userId) => ({ deviceId: did, userId })) : [];
  if (rows.length) await db.insert(A).values(rows);
  return { status: id ? 200 : 201, json: { success: true, message: id ? "Cihaz başarıyla güncellendi." : "Cihaz başarıyla oluşturuldu.", data: await cihazGetir(u, did) } };
}

export async function cihazSil(u: U, id: number) {
  const d = await cihazSatiri(u, id);
  if (!d) return hata("Cihaz bulunamadı.", undefined, 404);
  await db.update(D).set({ deletedAt: new Date() }).where(eq(D.id, id));
  await audit({ tenantId: u.tenantId, entityType: "device", entityId: id, action: "deleted", actorUserId: u.id });
  return { status: 200, json: { success: true, message: "Cihaz başarıyla silindi" } };
}

/* ───────── İşlem kayıtları (izlenebilirlik ağacı) ───────── */

type Olay = typeof E.$inferSelect;
function kayitJson(r: Olay & { performerName?: string | null }) {
  const m = (r.measurements ?? null) as Record<string, unknown> | null;
  return {
    id: r.id, device_id: r.deviceId, record_type: r.type, performed_date: r.performedOn, next_due_date: r.nextDueOn, status: SONUC(r.result),
    performed_by: r.performedBy ? { id: r.performedBy, name: r.performerName ?? "" } : null, performed_by_company: r.lab, description: r.notes,
    view_url: r.fileId ? `/files/${r.fileId}?inline=1` : null, file_id: r.fileId,
    verification_data: m && (Array.isArray(m.points) || Array.isArray(m.checks)) ? { points: m.points ?? [], checks: m.checks ?? [] } : null,
    reference_device_id: m && m.reference_device_id ? Number(m.reference_device_id) : null, created_at: r.createdAt,
  };
}
export type KayitJson = ReturnType<typeof kayitJson>;

export async function kayitListe(u: U, q: Record<string, string>) {
  const did = Number(q.device_id), per = Math.min(100, Math.max(1, Number(q.per_page) || 10)), page = Math.max(1, Number(q.page) || 1);
  const k: (SQL | undefined)[] = [eq(E.tenantId, u.tenantId), did ? eq(E.deviceId, did) : undefined];
  if ((TIPLER as readonly string[]).includes(q.record_type)) k.push(eq(E.type, q.record_type as Tip));
  if (tarihMi(q.start_date ?? "")) k.push(gte(E.performedOn, q.start_date));
  if (tarihMi(q.end_date ?? "")) k.push(lte(E.performedOn, q.end_date));
  const [{ n }] = await db.select({ n: count() }).from(E).where(and(...k));
  const rows = await db.select({ e: E, performerName: schema.users.name }).from(E).leftJoin(schema.users, eq(schema.users.id, E.performedBy))
    .where(and(...k)).orderBy(desc(E.performedOn), desc(E.id)).limit(per).offset((page - 1) * per);
  return { data: rows.map((r) => kayitJson({ ...r.e, performerName: r.performerName })), pagination: { total: Number(n), per_page: per, current_page: page, last_page: Math.max(1, Math.ceil(Number(n) / per)) } };
}

export async function kayitGetir(u: U, id: number) {
  const [r] = await db.select({ e: E, performerName: schema.users.name }).from(E).leftJoin(schema.users, eq(schema.users.id, E.performedBy)).where(and(eq(E.id, id), eq(E.tenantId, u.tenantId)));
  return r ? kayitJson({ ...r.e, performerName: r.performerName }) : null;
}

/** Cihazın o türdeki son/sonraki tarihi en yeni kayıttan yeniden hesaplanır */
async function tarihleriTazele(deviceId: number, t: Tip) {
  const [d] = await db.select().from(D).where(eq(D.id, deviceId));
  if (!d) return;
  const [son] = await db.select({ on: E.performedOn }).from(E).where(and(eq(E.deviceId, deviceId), eq(E.type, t))).orderBy(desc(E.performedOn), desc(E.id)).limit(1);
  const v = d[`${t}PeriodValue`], un = d[`${t}PeriodUnit`];
  const last = son?.on ?? null;
  await db.update(D).set({ [`last${CAP[t]}Date`]: last, [`next${CAP[t]}Date`]: last && v && un ? addPeriod(last, v, un) : null }).where(eq(D.id, deviceId));
}

/** POST /api/device-maintenance-records ve /{id} (_method=PUT) */
export async function kayitKaydet(u: U, id: number | null, fd: FormData) {
  const e: Record<string, string[]> = {};
  const onceki = id ? (await db.select().from(E).where(and(eq(E.id, id), eq(E.tenantId, u.tenantId))))[0] : null;
  if (id && !onceki) return hata("Kayıt bulunamadı.", undefined, 404);
  const deviceId = onceki?.deviceId ?? Number(str(fd, "device_id"));
  const d = deviceId ? await cihazSatiri(u, deviceId) : null;
  if (!d) return hata("Cihaz bulunamadı.", undefined, 404);
  const sch = str(fd, "schedule_id") as Tip;
  if (!(TIPLER as readonly string[]).includes(sch) || !d[`has${CAP[sch]}`]) e.schedule_id = ["Lütfen işlem türünü (periyot) seçiniz."];
  const tarih = str(fd, "performed_date");
  if (!tarihMi(tarih)) e.performed_date = ["İşlem tarihi zorunludur."];
  else if (tarih > localDate()) e.performed_date = ["İşlem tarihi bugünden ileri olamaz."];
  const status = str(fd, "status") || "suitable";
  if (!["suitable", "minor", "unsuitable"].includes(status)) e.status = ["Geçerli bir sonuç seçiniz."];
  const by = str(fd, "performed_by") ? Number(str(fd, "performed_by")) : null, firma = str(fd, "performed_by_company") || null;
  if (!by && !firma) e.performed_by = ["İşlemi yapan personeli veya firmayı belirtiniz."];
  const ek = fd.get("attachment");
  if (isFile(ek) && ek.size > 10 * 1024 * 1024) e.attachment = ["Dosya boyutu 10MB'dan büyük olamaz."];
  let vData: Record<string, unknown> | null = null;
  try { const v = JSON.parse(str(fd, "verification_data") || "null"); if (v && typeof v === "object") vData = v; } catch { /* boş */ }
  const ref = str(fd, "reference_device_id") ? Number(str(fd, "reference_device_id")) : null;
  if (Object.keys(e).length) return hata(Object.values(e)[0][0], e);
  const v = d[`${sch}PeriodValue`], un = d[`${sch}PeriodUnit`];
  const nextDue = v && un ? addPeriod(tarih, v, un) : null;
  let fileId = onceki?.fileId ?? null;
  if (isFile(ek)) fileId = (await storeFile({ tenantId: u.tenantId, file: ek, ownerType: "device", ownerId: deviceId, category: "certificate", uploadedBy: u.id })).id;
  else if (str(fd, "remove_attachment") === "1") fileId = null;
  const values = {
    type: sch, performedOn: tarih, nextDueOn: nextDue, result: status, lab: firma, performedBy: by, notes: str(fd, "description") || null, fileId,
    measurements: vData ? { ...vData, reference_device_id: ref } : null,
  };
  let rid: number;
  if (onceki) {
    await db.update(E).set(values).where(eq(E.id, onceki.id));
    rid = onceki.id;
    if (onceki.type !== sch) await tarihleriTazele(deviceId, onceki.type);
  } else {
    const [r] = await db.insert(E).values({ ...values, tenantId: u.tenantId, deviceId }).returning({ id: E.id });
    rid = r.id;
  }
  await tarihleriTazele(deviceId, sch);
  await audit({ tenantId: u.tenantId, entityType: "device", entityId: deviceId, action: onceki ? `${sch}_record_updated` : `${sch}_recorded`, actorUserId: u.id, meta: { recordId: rid } });
  return { status: onceki ? 200 : 201, json: { success: true, message: onceki ? "Kayıt güncellendi." : "Kayıt başarıyla oluşturuldu.", data: await kayitGetir(u, rid) } };
}

export async function kayitSil(u: U, id: number) {
  const [r] = await db.select().from(E).where(and(eq(E.id, id), eq(E.tenantId, u.tenantId)));
  if (!r) return hata("Kayıt bulunamadı.", undefined, 404);
  await db.delete(E).where(eq(E.id, id));
  await tarihleriTazele(r.deviceId, r.type);
  await audit({ tenantId: u.tenantId, entityType: "device", entityId: r.deviceId, action: `${r.type}_record_deleted`, actorUserId: u.id, meta: { recordId: id } });
  return { status: 200, json: { success: true, message: "Kayıt başarıyla silindi" } };
}

/* ───────── Olay takip (fleet) ───────── */

export async function filoOzet(u: U) {
  const rows = await db.select().from(D).where(and(eq(D.tenantId, u.tenantId), isNull(D.deletedAt))).orderBy(asc(D.name));
  const today = localDate(), gun = (s: string) => Math.round((Date.parse(s) - Date.parse(today)) / 86400000);
  const s = { total: rows.length, active: rows.filter((r) => r.status === "active").length, maintenance_overdue: 0, maintenance_soon: 0, verification_overdue: 0, verification_soon: 0, calibration_overdue: 0, calibration_soon: 0 };
  const upcoming: { schedule_id: string; device_id: number; device_name: string; serial: string | null; type: Tip; type_label: string; next_date: string; days_until: number }[] = [];
  for (const d of rows) for (const p of programlar(d)) {
    if (!p.next_date) continue;
    const g = gun(p.next_date);
    if (g < 0) s[`${p.type}_overdue`]++; else if (g <= 30) s[`${p.type}_soon`]++;
    if (g <= 30) upcoming.push({ schedule_id: `${d.id}-${p.type}`, device_id: d.id, device_name: d.name, serial: d.serialNumber, type: p.type, type_label: TIP_ETIKET[p.type], next_date: p.next_date, days_until: g });
  }
  upcoming.sort((a, b) => a.days_until - b.days_until);
  return { success: true, data: { summary: s, upcoming } };
}

/** POST /api/devices/fleet/import — CSV (name zorunlu; manufacturer, model, serial_number, usage_type, notes) */
export async function filoIceAktar(u: U, fd: FormData) {
  const f = fd.get("file");
  if (!isFile(f)) return hata("Dosya alanı zorunludur.", { file: ["Dosya alanı zorunludur."] });
  if (f.size > 2 * 1024 * 1024) return hata("Dosya en fazla 2 MB olabilir.", { file: ["Dosya en fazla 2 MB olabilir."] });
  const satirlar = (await f.text()).replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!satirlar.length) return { status: 200, json: { success: false, message: "Dosya boş.", data: { created: 0, skipped: 0, errors: ["Dosya boş."] } } };
  const ayr = satirlar[0].includes(";") ? ";" : ",";
  const hucre = (l: string) => l.split(ayr).map((c) => c.trim().replace(/^"|"$/g, "").replace(/""/g, '"'));
  const bas = hucre(satirlar[0]).map((h) => h.toLowerCase());
  if (!bas.includes("name")) return { status: 200, json: { success: false, message: "Zorunlu sütun eksik: name", data: { created: 0, skipped: 0, errors: ["Zorunlu sütun eksik: name"] } } };
  const veri = satirlar.slice(1);
  if (veri.length > 200) return { status: 200, json: { success: false, message: "En fazla 200 satır içe aktarılabilir.", data: { created: 0, skipped: 0, errors: ["En fazla 200 satır içe aktarılabilir."] } } };
  let created = 0, skipped = 0;
  const errors: string[] = [];
  for (const [i, l] of veri.entries()) {
    const c = hucre(l), g = (k: string) => c[bas.indexOf(k)] ?? "";
    const name = g("name");
    if (!name) { skipped++; errors.push(`Satır ${i + 2}: name boş`); continue; }
    const usage = g("usage_type") === "intermediate_verification" ? "verification" : "field";
    await db.insert(D).values({ tenantId: u.tenantId, name: name.slice(0, 255), manufacturer: g("manufacturer") || null, model: g("model") || null, serialNumber: g("serial_number") || null, usageType: usage, notes: g("notes") || null, scanToken: randomBytes(24).toString("base64url").slice(0, 32) });
    created++;
  }
  if (created) await audit({ tenantId: u.tenantId, entityType: "device", entityId: 0, action: "imported", actorUserId: u.id, meta: { created, skipped } });
  return { status: 200, json: { success: true, message: `${created} cihaz içe aktarıldı.`, data: { created, skipped, errors } } };
}

/* ───────── Seçim listeleri ───────── */

export async function departmanAra(u: U, q: Record<string, string>) {
  const s = (q.search ?? "").trim(), per = Math.min(100, Math.max(1, Number(q.per_page) || 15));
  const P = schema.departments;
  const k = and(eq(P.tenantId, u.tenantId), s ? ilike(P.name, `%${s}%`) : undefined);
  const [[{ n }], rows] = await Promise.all([db.select({ n: count() }).from(P).where(k), db.select().from(P).where(k).orderBy(asc(P.name)).limit(per)]);
  return { status: "success", data: { data: rows.map((r) => ({ id: r.id, name: r.name, code: r.code, description: r.description, is_active: r.isActive, manager_id: r.managerId, backup_manager_id: r.deputyId })), recordsTotal: Number(n), recordsFiltered: Number(n), draw: 1 } };
}

export async function personelAra(u: U, q: Record<string, string>) {
  const s = (q.search ?? "").trim(), per = Math.min(100, Math.max(1, Number(q.per_page) || 15)), page = Math.max(1, Number(q.page) || 1);
  const US = schema.users, M = schema.userEmails;
  const k = and(eq(US.tenantId, u.tenantId), isNull(US.companyId), eq(US.isActive, true), s ? ilike(US.name, `%${s}%`) : undefined);
  const email = sql<string | null>`(select ${M.email} from ${M} where ${M.userId} = ${nit(US.id)} order by ${M.isPrimary} desc limit 1)`;
  const [[{ n }], rows] = await Promise.all([
    db.select({ n: count() }).from(US).where(k),
    db.select({ id: US.id, name: US.name, email, avatar: US.avatarPath }).from(US).where(k).orderBy(asc(US.name)).limit(per).offset((page - 1) * per),
  ]);
  const total = Number(n), last = Math.max(1, Math.ceil(total / per));
  return { status: "success", data: { current_page: page, data: rows.map((r) => ({ ...r, avatar: r.avatar ? `/${r.avatar}` : null })), from: total ? (page - 1) * per + 1 : null, last_page: last, per_page: per, to: Math.min(total, page * per), total } };
}

/** İşlem kaydı formu için personel ve referans cihaz seçenekleri */
export async function kayitFormVerisi(u: U, deviceId: number) {
  const US = schema.users;
  const [personel, referans] = await Promise.all([
    db.select({ id: US.id, name: US.name }).from(US).where(and(eq(US.tenantId, u.tenantId), isNull(US.companyId), eq(US.isActive, true))).orderBy(asc(US.name)),
    db.select({ id: D.id, name: D.name, serial: D.serialNumber }).from(D).where(and(eq(D.tenantId, u.tenantId), isNull(D.deletedAt), isNotNull(D.id), sql`${D.id} <> ${deviceId}`)).orderBy(asc(D.name)),
  ]);
  return { personel, referans };
}

/* ───────── PDF'ler ───────── */

const trT = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : "—");

/** Ara doğrulama kaydı PDF'i (ölçüm noktaları + soru kontrolleri) */
export async function dogrulamaPdf(u: U, id: number) {
  const { esc, htmlToPdf, pdfBrand, pdfShell } = await import("@/lib/pdf");
  const k = await kayitGetir(u, id);
  if (!k || !k.verification_data) return null;
  const d = await cihazSatiri(u, k.device_id);
  if (!d) return null;
  const ref = k.reference_device_id ? await cihazSatiri(u, k.reference_device_id) : null;
  const th = 'style="padding:4px 6px;border:1px solid #1e3a8a;background:#1e3a8a;color:#fff"', td = 'style="padding:4px 6px;border:1px solid #d1d5db"';
  const satir = (a: string, b: string) => `<tr><th style="text-align:left;width:32%;background:#f3f4f6;padding:4px 6px;border:1px solid #d1d5db">${esc(a)}</th><td ${td}>${esc(b)}</td></tr>`;
  const acc = d.verificationAcceptance != null ? Number(d.verificationAcceptance) : 0, unit = d.verificationUnit ?? "";
  const pts = (k.verification_data.points ?? []) as { nominal: string; measured: string; reference: string }[];
  const checks = (k.verification_data.checks ?? []) as { title: string; items: { question: string; ok: boolean }[] }[];
  const body = `<table style="width:100%;border-collapse:collapse;margin-bottom:10px">
${satir("Cihaz", d.name)}${satir("Üretici / Model", [d.manufacturer, d.model].filter(Boolean).join(" ") || "—")}${satir("Seri No", d.serialNumber ?? "—")}
${satir("İşlem Tarihi", trT(k.performed_date))}${satir("Sonraki Vade", trT(k.next_due_date))}${satir("İşlemi Yapan", k.performed_by?.name || k.performed_by_company || "—")}
${ref ? satir("Referans Cihaz", `${ref.name}${ref.serialNumber ? ` (${ref.serialNumber})` : ""}`) : ""}${acc ? satir("Kabul Kriteri", `± ${acc} ${unit}`) : ""}
${satir("Sonuç", k.status === "unsuitable" ? "UYGUN DEĞİL" : k.status === "minor" ? "MİNÖR" : "UYGUN")}</table>
${pts.length ? `<table style="width:100%;border-collapse:collapse;margin-bottom:10px"><thead><tr><th ${th}>Nominal</th><th ${th}>Ölçülen</th><th ${th}>Referans</th><th ${th}>Fark</th><th ${th}>Sonuç</th></tr></thead><tbody>
${pts.map((p) => { const f = Number(p.measured) - Number(p.reference), ok = acc > 0 && Math.abs(f) <= acc; return `<tr><td ${td}>${esc(p.nominal)} ${esc(unit)}</td><td ${td}>${esc(p.measured)}</td><td ${td}>${esc(p.reference)}</td><td ${td}>${isNaN(f) ? "—" : (f > 0 ? "+" : "") + f.toFixed(2)}</td><td ${td}>${ok ? "Uygun" : "Uygun değil"}</td></tr>`; }).join("")}</tbody></table>` : ""}
${checks.map((g) => `<table style="width:100%;border-collapse:collapse;margin-bottom:10px"><thead><tr><th ${th} style="text-align:left">${esc(g.title || "Kontroller")}</th><th ${th} style="width:18%">Sonuç</th></tr></thead><tbody>${g.items.map((i) => `<tr><td ${td}>${esc(i.question)}</td><td ${td} style="text-align:center">${i.ok ? "✓ Uygun" : "✗ Uygun değil"}</td></tr>`).join("")}</tbody></table>`).join("")}
${k.description ? `<p style="margin-top:8px"><b>Açıklama:</b> ${esc(k.description)}</p>` : ""}`;
  const html = pdfShell({ title: "ARA DOĞRULAMA KAYDI", docTitle: `Doğrulama Kaydı ${k.id}`, brand: await pdfBrand(u.tenantId), footer: `Doğrulama Kaydı · ${esc(d.name)}`, body });
  return { pdf: await htmlToPdf(html), ad: `dogrulama-kaydi-${k.id}.pdf` };
}

/** Olay takip özeti PDF'i (/admin/devices/fleet/export-pdf) */
export async function filoPdf(u: U) {
  const { esc, htmlToPdf, pdfBrand, pdfShell } = await import("@/lib/pdf");
  const { data } = await filoOzet(u);
  const s = data.summary;
  const th = 'style="padding:4px 6px;border:1px solid #1e3a8a;background:#1e3a8a;color:#fff;text-align:left"', td = 'style="padding:4px 6px;border:1px solid #d1d5db"';
  const kutu = (a: string, b: string | number, c: string) => `<td style="border:1px solid #d1d5db;padding:6px;width:25%"><div style="font-size:9px;color:#64748b">${esc(a)}</div><div style="font-size:16px;font-weight:700">${esc(b)}</div><div style="font-size:9px;color:#64748b">${esc(c)}</div></td>`;
  const body = `<table style="width:100%;border-collapse:collapse;margin-bottom:10px"><tr>${kutu("Toplam Cihaz", s.total, `Aktif: ${s.active}`)}${kutu("Bakım Gecikmiş", s.maintenance_overdue, `${s.maintenance_soon} yaklaşan`)}${kutu("Doğrulama Gecikmiş", s.verification_overdue, `${s.verification_soon} yaklaşan`)}${kutu("Kalibrasyon Gecikmiş", s.calibration_overdue, `${s.calibration_soon} yaklaşan`)}</tr></table>
<h3 style="font-size:12px;margin:8px 0 4px">Yaklaşan Vadeler (30 gün)</h3>
${data.upcoming.length ? `<table style="width:100%;border-collapse:collapse"><thead><tr><th ${th}>Cihaz</th><th ${th}>Seri No</th><th ${th}>Tür</th><th ${th}>Vade</th><th ${th}>Kalan</th></tr></thead><tbody>${data.upcoming.map((x) => `<tr><td ${td}>${esc(x.device_name)}</td><td ${td}>${esc(x.serial ?? "")}</td><td ${td}>${esc(x.type_label)}</td><td ${td}>${trT(x.next_date)}</td><td ${td}>${x.days_until < 0 ? `${Math.abs(x.days_until)} gün gecikmiş` : x.days_until === 0 ? "Bugün" : `${x.days_until} gün`}</td></tr>`).join("")}</tbody></table>` : `<p>Bu hafta vadesi yaklaşan cihaz yok.</p>`}`;
  const html = pdfShell({ title: "CİHAZ OLAY TAKİP ÖZETİ", docTitle: "Olay Takip Yönetimi", brand: await pdfBrand(u.tenantId), footer: `Olay Takip · ${trT(localDate())}`, body });
  return await htmlToPdf(html);
}
