import "server-only";
import { nit } from "@/lib/nitelik";
import { and, asc, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { storeFile } from "@/lib/storage";
import { LEAVE_STATUS_LABEL, leaveBalance } from "@/lib/leave-balance";
import { tatilHaritasi } from "@/lib/tatiller";
import { localDate } from "@/lib/utils";

/* Orijinal /api/leave-requests, /api/leave-types ve /admin/leaves/export karşılığı (leaves-hub.js ile aynı biçim). */

type U = { id: number; tenantId: number; name: string; can: (k: string) => boolean };
const lt = schema.leaveTypes, lr = schema.leaveRequests;
const gunEkle = (t: string, n: number) => new Date(Date.parse(t + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tarihMi = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));

export const izinYetki = (u: U) => ({
  canManage: u.can("leaves.manage"), canApprove: u.can("leaves.approve"), canReject: u.can("leaves.reject") || u.can("leaves.approve"),
  canTypes: u.can("leaves.types"), canCreate: u.can("leaves.create"), canCancel: u.can("leaves.cancel"), canCreateForOthers: u.can("leaves.create_for_others"),
});

export function typeJson(t: typeof lt.$inferSelect) {
  return {
    id: t.id, slug: t.slug, name: t.name, color: t.color, icon: t.icon, is_paid: t.isPaid, requires_document: t.requiresDocument,
    counts_against_annual: t.deductsAnnual, max_days_per_year: t.maxPerYear, max_days_per_request: t.maxPerRequest, is_active: t.isActive,
    sort_order: t.sort, description: t.description, created_at: t.createdAt.toISOString().replace(/\.\d+Z$/, "+00:00"),
  };
}
export async function leaveTypes(T: number, onlyActive = false) {
  return (await db.select().from(lt).where(and(eq(lt.tenantId, T), onlyActive ? eq(lt.isActive, true) : undefined)).orderBy(asc(lt.sort), asc(lt.id))).map(typeJson);
}

const fmtGun = (n: number) => (n % 1 === 0 ? String(n) : String(n).replace(".", ","));

/** Talep gün sayısı: yıllık izinde pazar ve resmi tatiller düşülür (orijinal yillikGun); diğerlerinde takvim günü. */
export function talepGunu(bas: string, bit: string, yillik: boolean, yarim: boolean) {
  const dc = Math.floor((Date.parse(bit) - Date.parse(bas)) / 864e5) + 1;
  if (dc <= 0) return 0;
  if (!yillik) return yarim ? (dc === 1 ? 0.5 : dc - 0.5) : dc;
  const tatil = tatilHaritasi(bas, bit);
  let toplam = 0, son = 0;
  for (let t = bas; t <= bit; t = gunEkle(t, 1)) {
    son = new Date(t + "T12:00:00Z").getUTCDay() === 0 ? 0 : 1 - Number(tatil[t] || 0);
    toplam += son;
  }
  if (yarim) toplam -= son - Math.min(son, 0.5);
  return toplam;
}

type Row = { r: typeof lr.$inferSelect; ad: string; eposta: string | null; t: typeof lt.$inferSelect; onaylayan: string | null; departman: string | null };
function reqJson(x: Row) {
  const yarim = x.r.startPart !== "full" || x.r.endPart !== "full";
  return {
    id: x.r.id, user: { id: x.r.userId, name: x.ad, email: x.eposta }, leave_type: { id: x.t.id, name: x.t.name, color: x.t.color, icon: x.t.icon },
    start_date: x.r.startDate, end_date: x.r.endDate, days_count: Number(x.r.days), half_day: yarim,
    half_day_part: yarim ? (x.r.startPart !== "full" ? x.r.startPart : x.r.endPart) : null,
    status: x.r.status, status_label: LEAVE_STATUS_LABEL[x.r.status], reason: x.r.reason, reject_reason: x.r.rejectReason,
    decided_by: x.onaylayan, decided_at: x.r.decidedAt, created_at: x.r.createdAt, file_id: x.r.fileId,
  };
}
const eposta = sql<string | null>`(select e.email from user_emails e where e.user_id = ${nit(lr.userId)} order by e.is_primary desc, e.id limit 1)`;
const departman = sql<string | null>`(select string_agg(d.name, ', ' order by d.id) from user_departments ud join departments d on d.id = ud.department_id where ud.user_id = ${nit(lr.userId)})`;
const onaylayan = sql<string | null>`(select u2.name from users u2 where u2.id = ${nit(lr.decidedBy)})`;

function kapsam(u: U, q: { status?: string; leave_type_id?: string; from?: string; to?: string; user_id?: string }) {
  const yon = u.can("leaves.manage") || u.can("leaves.approve");
  const uid = q.user_id && /^\d+$/.test(q.user_id) ? Number(q.user_id) : null;
  return and(eq(lr.tenantId, u.tenantId),
    uid != null ? (yon || uid === u.id ? eq(lr.userId, uid) : eq(lr.userId, u.id)) : yon ? undefined : eq(lr.userId, u.id),
    q.status && ["pending", "approved", "rejected", "cancelled"].includes(q.status) ? eq(lr.status, q.status as "pending") : undefined,
    q.leave_type_id && /^\d+$/.test(q.leave_type_id) ? eq(lr.leaveTypeId, Number(q.leave_type_id)) : undefined,
    tarihMi(q.from) ? gte(lr.endDate, q.from) : undefined, tarihMi(q.to) ? lte(lr.startDate, q.to) : undefined);
}

export async function leaveRequests(u: U, q: Record<string, string | undefined>) {
  const per = [10, 25, 50, 100].includes(Number(q.per_page)) ? Number(q.per_page) : Number(q.per_page) === 1 ? 1 : 25;
  const w = kapsam(u, q);
  const [{ n }] = await db.select({ n: count() }).from(lr).where(w);
  const last = Math.max(1, Math.ceil(n / per)), page = Math.min(last, Math.max(1, Number(q.page) || 1));
  const rows = await db.select({ r: lr, ad: schema.users.name, eposta, t: lt, onaylayan, departman }).from(lr)
    .innerJoin(schema.users, eq(schema.users.id, lr.userId)).innerJoin(lt, eq(lt.id, lr.leaveTypeId))
    .where(w).orderBy(desc(lr.createdAt), desc(lr.id)).limit(per).offset((page - 1) * per);
  return { success: true, data: rows.map(reqJson), pagination: { total: n, per_page: per, current_page: page, last_page: last } };
}

export async function leaveRequest(u: U, id: number) {
  const [x] = await db.select({ r: lr, ad: schema.users.name, eposta, t: lt, onaylayan, departman }).from(lr)
    .innerJoin(schema.users, eq(schema.users.id, lr.userId)).innerJoin(lt, eq(lt.id, lr.leaveTypeId)).where(and(eq(lr.tenantId, u.tenantId), eq(lr.id, id)));
  if (!x) return null;
  if (x.r.userId !== u.id && !u.can("leaves.manage") && !u.can("leaves.approve")) return null;
  return { ...reqJson(x), departman: x.departman, requires_document: x.t.requiresDocument, is_paid: x.t.isPaid, counts_against_annual: x.t.deductsAnnual };
}

export async function tabSayilari(u: U) {
  const yon = u.can("leaves.manage") || u.can("leaves.approve");
  const [m] = await db.select({ n: count() }).from(lr).where(and(eq(lr.tenantId, u.tenantId), eq(lr.userId, u.id)));
  const [p] = await db.select({ n: count() }).from(lr).where(and(eq(lr.tenantId, u.tenantId), eq(lr.status, "pending"), yon ? undefined : eq(lr.userId, u.id)));
  const [a] = await db.select({ n: count() }).from(lr).where(and(eq(lr.tenantId, u.tenantId), yon ? undefined : eq(lr.userId, u.id)));
  const [t] = await db.select({ n: count() }).from(lt).where(and(eq(lt.tenantId, u.tenantId), eq(lt.isActive, true)));
  return { mine: m.n, pending: p.n, all: a.n, types: t.n };
}

export async function personelListesi(T: number) {
  return db.select({ id: schema.users.id, name: schema.users.name, email: sql<string | null>`(select e.email from user_emails e where e.user_id = ${schema.users.id} order by e.is_primary desc, e.id limit 1)` })
    .from(schema.users).where(and(eq(schema.users.tenantId, T), eq(schema.users.kind, "staff"), eq(schema.users.isActive, true), sql`${schema.users.deletedAt} is null`)).orderBy(asc(schema.users.name));
}

const IZINLI_UZANTI = /\.(pdf|jpe?g|png|webp|docx|xlsx)$/i;
export async function leaveCreate(u: U, fd: FormData) {
  if (!u.can("leaves.create")) return { status: 403, json: { success: false, message: "Bu işlem için yetkiniz yok." } };
  const T = u.tenantId, errors: Record<string, string[]> = {};
  const hedefQ = String(fd.get("target_user_id") ?? "");
  let hedef = u.id;
  if (hedefQ) {
    if (!u.can("leaves.create_for_others")) return { status: 403, json: { success: false, message: "Başkası adına izin talebi oluşturma yetkiniz yok." } };
    const [p] = await db.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.tenantId, T), eq(schema.users.id, Number(hedefQ)), eq(schema.users.kind, "staff")));
    if (!p) errors.target_user_id = ["Seçilen personel bulunamadı."]; else hedef = p.id;
  }
  const tid = Number(fd.get("leave_type_id"));
  const [tip] = tid ? await db.select().from(lt).where(and(eq(lt.tenantId, T), eq(lt.id, tid), eq(lt.isActive, true))) : [];
  if (!tip) errors.leave_type_id = ["İzin türü seçiniz."];
  const bas = String(fd.get("start_date") ?? ""), bit = String(fd.get("end_date") ?? "");
  if (!tarihMi(bas)) errors.start_date = ["Başlangıç tarihi zorunludur."];
  if (!tarihMi(bit)) errors.end_date = ["Bitiş tarihi zorunludur."];
  else if (tarihMi(bas) && bit < bas) errors.end_date = ["Bitiş tarihi başlangıç tarihinden önce olamaz."];
  if (tarihMi(bas) && bas < gunEkle(localDate(), -60)) errors.start_date = ["Başlangıç tarihi en fazla 60 gün geriye girilebilir."];
  const yarim = fd.get("half_day") === "1", parca = String(fd.get("half_day_part") ?? "");
  if (yarim && (bas !== bit || !["am", "pm"].includes(parca))) errors.half_day_part = ["Yarım gün yalnız tek günlük taleplerde seçilebilir."];
  const neden = String(fd.get("reason") ?? "").trim().slice(0, 2000) || null;
  const dosya = fd.get("attachment");
  const dosyaVar = typeof dosya === "object" && dosya !== null && "size" in dosya && dosya.size > 0;
  if (tip?.requiresDocument && !dosyaVar) errors.attachment = ["Bu izin türü için belge eklemek zorunludur."];
  if (dosyaVar) {
    const f = dosya as File;
    if (f.size > 10 * 1024 * 1024) errors.attachment = ["Belge en fazla 10 MB olabilir."];
    else if (!IZINLI_UZANTI.test(f.name)) errors.attachment = ["Belge PDF, Word (docx), Excel (xlsx) veya görsel olmalıdır."];
  }
  if (Object.keys(errors).length) return { status: 422, json: { success: false, message: Object.values(errors)[0][0], errors } };
  const gun = talepGunu(bas, bit, tip!.deductsAnnual, yarim);
  if (gun <= 0) return { status: 422, json: { success: false, message: "Seçilen tarihlerde izinden düşülecek iş günü yok.", errors: { end_date: ["Seçilen tarihlerde izinden düşülecek iş günü yok."] } } };
  if (tip!.maxPerRequest != null && gun > tip!.maxPerRequest) return { status: 422, json: { success: false, message: `${tip!.name} için tek talepte en fazla ${tip!.maxPerRequest} gün alınabilir.`, errors: { end_date: [`${tip!.name} için tek talepte en fazla ${tip!.maxPerRequest} gün alınabilir.`] } } };
  // Çakışma: aynı kişinin bekleyen/onaylı başka talebiyle kesişme
  const [ck] = await db.select({ id: lr.id }).from(lr).where(and(eq(lr.tenantId, T), eq(lr.userId, hedef), sql`${lr.status} in ('pending','approved')`, lte(lr.startDate, bit), gte(lr.endDate, bas))).limit(1);
  if (ck) return { status: 422, json: { success: false, message: "Bu tarihlerde zaten bir izin talebi var.", errors: { start_date: ["Bu tarihlerde zaten bir izin talebi var."] } } };
  if (tip!.deductsAnnual) {
    const bk = await leaveBalance(T, hedef);
    const b = bk.balances.find((x) => x.leave_type_id === tip!.id);
    const bekleyen = await db.select({ s: sql<string>`coalesce(sum(${lr.days}),0)` }).from(lr).where(and(eq(lr.tenantId, T), eq(lr.userId, hedef), eq(lr.leaveTypeId, tip!.id), eq(lr.status, "pending")));
    const kalan = (b?.remaining_days ?? 0) - Number(bekleyen[0].s);
    if (bk.hire_date_missing) return { status: 422, json: { success: false, message: bk.reason, errors: { leave_type_id: [bk.reason!] } } };
    if (gun > kalan) return { status: 422, json: { success: false, message: `Yetersiz yıllık izin bakiyesi. Kalan: ${fmtGun(kalan)} gün, talep: ${fmtGun(gun)} gün.`, errors: { end_date: [`Yetersiz yıllık izin bakiyesi. Kalan: ${fmtGun(kalan)} gün, talep: ${fmtGun(gun)} gün.`] } } };
  }
  if (tip!.maxPerYear != null) {
    const [k] = await db.select({ s: sql<string>`coalesce(sum(${lr.days}),0)` }).from(lr).where(and(eq(lr.tenantId, T), eq(lr.userId, hedef), eq(lr.leaveTypeId, tip!.id), sql`${lr.status} in ('pending','approved')`, sql`extract(year from ${lr.startDate}) = ${Number(bas.slice(0, 4))}`));
    if (Number(k.s) + gun > tip!.maxPerYear) return { status: 422, json: { success: false, message: `${tip!.name} için yıllık üst sınır ${tip!.maxPerYear} gündür.`, errors: { end_date: [`${tip!.name} için yıllık üst sınır ${tip!.maxPerYear} gündür.`] } } };
  }
  let fileId: number | null = null;
  if (dosyaVar) {
    const st = await storeFile({ tenantId: T, file: dosya as File, ownerType: "leave_request", category: "leave_attachment", uploadedBy: u.id });
    fileId = st.id;
  }
  const [r] = await db.insert(lr).values({
    tenantId: T, userId: hedef, leaveTypeId: tip!.id, startDate: bas, endDate: bit,
    startPart: yarim ? (parca as "am") : "full", endPart: yarim ? (parca as "am") : "full", days: String(gun), reason: neden, fileId, createdBy: u.id,
  }).returning({ id: lr.id });
  if (fileId) await db.update(schema.files).set({ ownerId: r.id }).where(eq(schema.files.id, fileId));
  await audit({ tenantId: T, entityType: "leave_request", entityId: r.id, action: "created", actorUserId: u.id, meta: { user_id: hedef, leave_type_id: tip!.id, days: gun } });
  return { status: 201, json: { success: true, message: hedef === u.id ? "Talebiniz oluşturuldu." : "İzin talebi personel adına oluşturuldu.", data: { id: r.id } } };
}

export async function leaveAction(u: U, id: number, verb: string, note?: string) {
  const [r] = await db.select().from(lr).where(and(eq(lr.tenantId, u.tenantId), eq(lr.id, id)));
  if (!r) return { status: 404, json: { success: false, message: "İzin talebi bulunamadı." } };
  if (r.status !== "pending") return { status: 422, json: { success: false, message: "Yalnız onay bekleyen talepler üzerinde işlem yapılabilir." } };
  const now = new Date();
  if (verb === "approve" || verb === "reject") {
    if (!(verb === "approve" ? u.can("leaves.approve") : u.can("leaves.reject") || u.can("leaves.approve"))) return { status: 403, json: { success: false, message: "Bu işlem için yetkiniz yok." } };
    if (r.userId === u.id) return { status: 403, json: { success: false, message: "Kendi izin talebinizi onaylayamaz veya reddedemezsiniz." } };
    await db.update(lr).set({ status: verb === "approve" ? "approved" : "rejected", decidedBy: u.id, decidedAt: now, rejectReason: verb === "reject" ? (note?.trim().slice(0, 2000) || null) : null, updatedAt: now }).where(eq(lr.id, id));
    await audit({ tenantId: u.tenantId, entityType: "leave_request", entityId: id, action: verb === "approve" ? "approved" : "rejected", actorUserId: u.id, meta: note ? { note } : undefined });
    return { status: 200, json: { success: true, message: verb === "approve" ? "Onaylandı." : "Reddedildi." } };
  }
  if (verb === "cancel") {
    if (r.userId !== u.id && !u.can("leaves.manage")) return { status: 403, json: { success: false, message: "Bu işlem için yetkiniz yok." } };
    if (!u.can("leaves.cancel") && !u.can("leaves.manage")) return { status: 403, json: { success: false, message: "Bu işlem için yetkiniz yok." } };
    await db.update(lr).set({ status: "cancelled", updatedAt: now }).where(eq(lr.id, id));
    await audit({ tenantId: u.tenantId, entityType: "leave_request", entityId: id, action: "cancelled", actorUserId: u.id });
    return { status: 200, json: { success: true, message: "İptal edildi." } };
  }
  return { status: 404, json: { success: false, message: "Bulunamadı." } };
}

/** Orijinal CSV: UTF-8 BOM, ';' ayraç, PHP fputcsv tırnaklama */
export async function leaveExport(u: U, q: Record<string, string | undefined>) {
  const tab = q.tab ?? "mine";
  const w = tab === "pending" ? kapsam(u, { status: "pending" }) : tab === "all" ? kapsam(u, q) : kapsam(u, { user_id: String(u.id) });
  const rows = await db.select({ r: lr, ad: schema.users.name, eposta, t: lt, onaylayan, departman }).from(lr)
    .innerJoin(schema.users, eq(schema.users.id, lr.userId)).innerJoin(lt, eq(lt.id, lr.leaveTypeId)).where(w).orderBy(desc(lr.createdAt), desc(lr.id)).limit(10000);
  const alan = (v: string) => (/[;"\s\n\r\\]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const tr = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
  const satirlar = [["Personel", "Departman", "İzin Türü", "Başlangıç", "Bitiş", "Gün", "Durum", "Onaylayan", "Talep Tarihi"]];
  for (const x of rows) {
    const c = new Date(x.r.createdAt.getTime() + 3 * 36e5).toISOString();
    satirlar.push([x.ad, x.departman ?? "", x.t.name, tr(x.r.startDate), tr(x.r.endDate), fmtGun(Number(x.r.days)), LEAVE_STATUS_LABEL[x.r.status], x.onaylayan ?? "", `${tr(c.slice(0, 10))} ${c.slice(11, 16)}`]);
  }
  return "﻿" + satirlar.map((s) => s.map(alan).join(";")).join("\n") + "\n";
}
