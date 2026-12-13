"use server";

import { flash } from "@/lib/flash";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { parseForm, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { createWorkOrder, updateWorkOrder } from "@/lib/work-orders";
import { localDate } from "@/lib/utils";
import { opt, optInt, reqInt } from "@/lib/zod";
import { sendReports } from "../reports/actions";

const json = <S extends z.ZodType>(s: S) => z.string().transform((v, ctx) => {
  try { return JSON.parse(v) as unknown; } catch { ctx.addIssue({ code: "custom", message: "Veri okunamadı." }); return z.NEVER; }
}).pipe(s);

const Schema = z.object({
  companyId: reqInt("Firma seçin."),
  branchId: optInt(),
  contactUserId: reqInt("Müşteri yetkilisi seçin."),
  offerId: optInt(),
  isgContractId: optInt(),
  inspectionAddress: z.string().trim().min(1, "Muayene adresi zorunludur."),
  openedOn: z.iso.date("İş emri tarihi zorunludur."),
  startAt: z.string().min(1, "Başlangıç zorunludur."),
  endAt: z.string().min(1, "Bitiş zorunludur."),
  notes: opt(),
  staff: json(z.array(z.object({ userId: z.number().int(), contractNo: z.string().nullable() })).min(1, "En az bir görevli personel seçin.")),
  items: json(z.array(z.object({
    id: z.number().int().nullable(), productId: z.number().int({ error: "Hizmet seçin." }), name: z.string().min(1),
    isAccredited: z.boolean(), periodMonths: z.number().int().nullable(), quantity: z.number().int().min(1), extraPoints: z.number().int().min(0), unitPrice: z.number().min(0),
    assignees: z.array(z.number().int().nullable()).optional(),
  })).min(1, "En az bir kalem ekleyin.")),
}).refine((v) => new Date(v.endAt) >= new Date(v.startAt), { path: ["endAt"], message: "Bitiş başlangıçtan önce olamaz." });

export async function saveWorkOrder(id: number | null, saveAsArg: boolean, _: ActionState, fd: FormData): Promise<ActionState> {
  // düzenleme ekranındaki "Farklı Kaydet" (orijinal saveAsNewWorkOrder): aynı formdan yeni iş emri, teklif bağı olmadan
  const saveAs = saveAsArg || fd.get("_saveAs") === "1";
  const user = await requirePerm(id && !saveAs ? "work_orders.update" : "work_orders.create");
  const p = parseForm(Schema, fd);
  if (p.state) return p.state;
  const T = user.tenantId;
  const d = fd.get("_saveAs") === "1" ? { ...p.data, offerId: null } : p.data;
  const [c] = await db.select({ id: schema.companies.id }).from(schema.companies).where(and(eq(schema.companies.id, d.companyId), eq(schema.companies.tenantId, T)));
  if (!c) return { error: "Firma bulunamadı." };
  // personel ve ürünler kiracıya ait mi
  const staffIds = d.staff.map((s) => s.userId);
  const okStaff = await db.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.tenantId, T), inArray(schema.users.id, staffIds)));
  if (okStaff.length !== new Set(staffIds).size) return { error: "Geçersiz personel seçimi." };
  const input = {
    ...d, startAt: new Date(d.startAt), endAt: new Date(d.endAt),
    staff: d.staff.map((s) => ({ userId: s.userId, contractNo: s.contractNo?.trim() || null })),
    // önizlemede seçilen kişi, iş emrinin personelinden biri olmalı
    items: d.items.map(({ id: _i, assignees, ...rest }) => { void _i; return { ...rest, assignees: assignees?.map((a) => (a && staffIds.includes(a) ? a : null)) }; }),
  };
  let woId: number;
  if (id && !saveAs) {
    const [wo] = await db.select().from(schema.workOrders).where(and(eq(schema.workOrders.id, id), eq(schema.workOrders.tenantId, T)));
    if (!wo) return { error: "İş emri bulunamadı." };
    if (wo.status === "cancelled") return { error: "İptal edilmiş iş emri düzenlenemez." };
    const warnings = await updateWorkOrder(T, id, { ...input, itemIds: d.items.map((i) => i.id) });
    await audit({ tenantId: T, entityType: "work_order", entityId: id, action: "updated", actorUserId: user.id, meta: { warnings } });
    woId = id;
  } else {
    const wo = await createWorkOrder(T, user.id, input);
    woId = wo.id;
    await audit({ tenantId: T, entityType: "work_order", entityId: wo.id, action: "created", actorUserId: user.id, meta: { no: wo.no, ...(saveAs && id ? { copiedFrom: id } : {}) } });
    if (d.offerId) await audit({ tenantId: T, entityType: "offer", entityId: d.offerId, action: "work_order_created", actorUserId: user.id, meta: { workOrderId: wo.id, no: wo.no } });
    for (const s of input.staff) if (s.userId !== user.id) await db.insert(schema.notifications).values({
      tenantId: T, userId: s.userId, type: "work_order_assigned", title: `Size yeni iş emri atandı: ${wo.no}`, url: `/admin/work-orders/${wo.id}`,
    });
  }
  revalidatePath("/admin/work-orders");
  await flash("Kaydedildi.");
  redirect(`/admin/work-orders/${woId}`);
}

/** "Tekliften Aktar": firmanın onaylı teklifleri ve kalemleri */
export async function approvedOffers(companyId: number) {
  const user = await requirePerm("work_orders.create", "work_orders.update");
  const offers = await db.select({ id: schema.offers.id, no: schema.offers.no, offerDate: schema.offers.offerDate, total: schema.offers.total }).from(schema.offers)
    .where(and(eq(schema.offers.tenantId, user.tenantId), eq(schema.offers.companyId, companyId), eq(schema.offers.status, "approved"), isNull(schema.offers.deletedAt)))
    .orderBy(desc(schema.offers.id));
  if (!offers.length) return [];
  const items = await db.select().from(schema.offerItems).where(inArray(schema.offerItems.offerId, offers.map((o) => o.id))).orderBy(asc(schema.offerItems.sort));
  return offers.map((o) => ({ ...o, items: items.filter((i) => i.offerId === o.id && i.productId).map((i) => ({
    productId: i.productId!, name: i.name, isAccredited: i.isAccredited, periodMonths: i.periodMonths, quantity: i.quantity, extraPoints: i.extraPoints, unitPrice: Number(i.unitPrice),
  })) }));
}

export async function cancelWorkOrder(id: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm("work_orders.update");
  const reason = String(fd.get("reason") ?? "").trim();
  if (!reason) return { error: "İptal nedeni zorunludur.", fieldErrors: { reason: ["Zorunlu"] } };
  await db.update(schema.workOrders).set({ status: "cancelled", cancelReason: reason })
    .where(and(eq(schema.workOrders.id, id), eq(schema.workOrders.tenantId, user.tenantId)));
  await audit({ tenantId: user.tenantId, entityType: "work_order", entityId: id, action: "cancelled", actorUserId: user.id, meta: { reason } });
  revalidatePath(`/admin/work-orders/${id}`); revalidatePath("/admin/work-orders");
  return { ok: true, message: "İş emri iptal edildi." };
}

export async function deleteWorkOrder(id: number) {
  const user = await requirePerm("work_orders.delete");
  await db.update(schema.workOrders).set({ deletedAt: new Date() }).where(and(eq(schema.workOrders.id, id), eq(schema.workOrders.tenantId, user.tenantId)));
  await db.update(schema.reports).set({ deletedAt: new Date() }).where(and(eq(schema.reports.workOrderId, id), eq(schema.reports.status, "pending")));
  await audit({ tenantId: user.tenantId, entityType: "work_order", entityId: id, action: "deleted", actorUserId: user.id });
  revalidatePath("/admin/work-orders");
  await flash("Silindi.");
  redirect("/admin/work-orders");
}

const QuickSchema = z.object({
  day: z.enum(["today", "tomorrow"]),
  inspectionAddress: z.string().trim().min(1, "Muayene adresi zorunludur."),
  staffIds: z.preprocess((v) => (v == null ? [] : Array.isArray(v) ? v : [v]), z.array(z.coerce.number().int()).min(1, "En az bir personel seçin.")),
  notes: opt(),
});

/** Teklif ekranından "Hızlı İş Emri": onaylı teklifin kalemleriyle tek adımda */
export async function quickWorkOrder(offerId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm("work_orders.create");
  const p = parseForm(QuickSchema, fd);
  if (p.state) return p.state;
  const T = user.tenantId;
  const [o] = await db.select().from(schema.offers).where(and(eq(schema.offers.id, offerId), eq(schema.offers.tenantId, T)));
  if (!o) return { error: "Teklif bulunamadı." };
  const items = await db.select().from(schema.offerItems).where(eq(schema.offerItems.offerId, offerId)).orderBy(asc(schema.offerItems.sort));
  const day = localDate(new Date(), p.data.day === "tomorrow" ? 1 : 0);
  const wo = await createWorkOrder(T, user.id, {
    companyId: o.companyId, branchId: o.branchId, contactUserId: o.contactUserId, offerId, inspectionAddress: p.data.inspectionAddress,
    openedOn: localDate(), startAt: new Date(`${day}T09:00:00+03:00`), endAt: new Date(`${day}T18:00:00+03:00`), notes: p.data.notes,
    staff: p.data.staffIds.map((userId) => ({ userId, contractNo: null })),
    items: items.filter((i) => i.productId).map((i) => ({
      productId: i.productId!, name: i.name, isAccredited: i.isAccredited, periodMonths: i.periodMonths, quantity: i.quantity, extraPoints: i.extraPoints, unitPrice: Number(i.unitPrice),
    })),
  });
  await audit({ tenantId: T, entityType: "work_order", entityId: wo.id, action: "created", actorUserId: user.id, meta: { no: wo.no, fromOffer: o.no } });
  await audit({ tenantId: T, entityType: "offer", entityId: offerId, action: "work_order_created", actorUserId: user.id, meta: { workOrderId: wo.id, no: wo.no } });
  revalidatePath(`/admin/offers/${offerId}`);
  await flash("Kaydedildi.");
  redirect(`/admin/work-orders/${wo.id}`);
}

/** "Onay İçin Klonla": aynı firma, kalem ve personelle yeni (başlanmamış) iş emri açar */
export async function cloneWorkOrder(id: number) {
  const user = await requirePerm("work_orders.create");
  const T = user.tenantId;
  const [wo] = await db.select().from(schema.workOrders).where(and(eq(schema.workOrders.id, id), eq(schema.workOrders.tenantId, T), isNull(schema.workOrders.deletedAt)));
  if (!wo) throw new Error("İş emri bulunamadı.");
  const [items, staff] = await Promise.all([
    db.select().from(schema.workOrderItems).where(eq(schema.workOrderItems.workOrderId, id)).orderBy(asc(schema.workOrderItems.sort)),
    db.select().from(schema.workOrderStaff).where(eq(schema.workOrderStaff.workOrderId, id)),
  ]);
  const copy = await createWorkOrder(T, user.id, {
    companyId: wo.companyId, branchId: wo.branchId, contactUserId: wo.contactUserId, offerId: wo.offerId, isgContractId: wo.isgContractId,
    inspectionAddress: wo.inspectionAddress, openedOn: localDate(), startAt: wo.startAt, endAt: wo.endAt, notes: wo.notes,
    staff: staff.map((s) => ({ userId: s.userId, contractNo: s.contractNo })),
    items: items.map((i) => ({ productId: i.productId, name: i.name, isAccredited: i.isAccredited, periodMonths: i.periodMonths, quantity: i.quantity, extraPoints: i.extraPoints, unitPrice: Number(i.unitPrice) })),
  });
  await audit({ tenantId: T, entityType: "work_order", entityId: copy.id, action: "created", actorUserId: user.id, meta: { no: copy.no, copiedFrom: id } });
  revalidatePath("/admin/work-orders");
  await flash(`${copy.no} oluşturuldu.`);
  redirect(`/admin/work-orders/${copy.id}`);
}

/** Rapor Gönder penceresi için önerilen alıcılar (firma yetkilileri) */
export async function woRecipients(ids: number[]) {
  const user = await requirePerm("work_orders.send_reports", "work_orders.view");
  const wos = await db.select({ c: schema.workOrders.companyId }).from(schema.workOrders).where(and(eq(schema.workOrders.tenantId, user.tenantId), inArray(schema.workOrders.id, ids)));
  if (!wos.length) return [];
  const rows = await db.select({ e: schema.userEmails.email }).from(schema.users)
    .innerJoin(schema.userEmails, and(eq(schema.userEmails.userId, schema.users.id), eq(schema.userEmails.isPrimary, true)))
    .where(and(inArray(schema.users.companyId, [...new Set(wos.map((w) => w.c))]), eq(schema.users.isActive, true), isNull(schema.users.deletedAt)));
  return [...new Set(rows.map((r) => r.e))];
}

/** Seçili iş emirlerinin tamamlanmış raporlarını e-postayla gönderir */
export async function sendWorkOrderReports(ids: number[], recipients: string[], onlyUnsent: boolean, withSummary: boolean) {
  const user = await requirePerm("work_orders.send_reports");
  const R = schema.reports;
  const reps = await db.select({ id: R.id, result: R.result }).from(R).where(and(eq(R.tenantId, user.tenantId), inArray(R.workOrderId, ids), eq(R.status, "completed"), isNull(R.deletedAt),
    onlyUnsent ? isNull(R.sentAt) : undefined));
  if (!reps.length) return { error: onlyUnsent ? "Gönderilmemiş tamamlanmış rapor yok." : "Gönderilebilir (tamamlanmış) rapor yok." };
  const c = (k: string) => reps.filter((r) => r.result === k).length;
  const note = withSummary ? `Muayene sonuçları özeti: ${reps.length} rapor — Uygun: ${c("suitable")}, Şartlı uygun: ${c("conditional")}, Uygun değil: ${c("unsuitable")}.` : "";
  const res = await sendReports(reps.map((r) => r.id), recipients.join(","), note);
  revalidatePath("/admin/work-orders");
  return res;
}

export type BulkEdit = { startAt?: string; reportDate?: string; nextDate?: string; approverUserId?: number | null };
/** Orijinal /api/work-orders/{id}/reports/bulk-reschedule(/preview) yanıt biçimi */
export type BulkRow = { id: number; report_number: string; old_inspection_date: string | null; new_inspection_date: string | null;
  status: "ok" | "moved" | "approved" | "delivered" | "no_slot"; is_filled: boolean; note?: string };
export type BulkResult = {
  rows: BulkRow[]; error?: string; message?: string; skipped_reports?: { report_number: string; reason: string }[];
  summary: { total: number; moved: number; no_slot: number; approved: number; delivered: number; applies: { report_date?: string; next_inspection_date?: string; approver_name?: string } };
};

/**
 * "Toplu Rapor Düzenle": önce önizleme (apply=false), sonra kaydet.
 * Muayene başlangıcı verilirse raporlar atanan personel bazında 08:00–18:00 arasına
 * hizmet süresi kadar sırayla yerleşir; gün dolarsa sonraki güne kayar.
 * Onaylı ve müşteriye teslim edilmiş raporlar değişmez.
 */
export async function bulkEditReports(woId: number, ids: number[], e: BulkEdit, apply: boolean): Promise<BulkResult> {
  const user = await requirePerm("reports.update", "work_orders.update");
  const R = schema.reports;
  const empty = { total: 0, moved: 0, no_slot: 0, approved: 0, delivered: 0, applies: {} };
  if (!ids.length) return { rows: [], summary: empty, error: "Lütfen en az bir rapor seçin." };
  const reps = await db.select({ r: R, dur: schema.products.inspectionDurationMin }).from(R).innerJoin(schema.products, eq(schema.products.id, R.productId))
    .where(and(eq(R.tenantId, user.tenantId), eq(R.workOrderId, woId), inArray(R.id, ids), isNull(R.deletedAt))).orderBy(asc(R.id));
  const fmtD = (d: Date | null) => (d ? new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(d).replace(",", "") : null);
  const fmtDay = (v: string) => v.split("-").reverse().join(".");
  const dayOf = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(d);
  const cursor = new Map<string, Date>();
  const place = (key: string, minutes: number) => {
    let t = cursor.get(key) ?? new Date(`${e.startAt}:00+03:00`);
    if (t.getTime() + minutes * 60000 > new Date(`${dayOf(t)}T18:00:00+03:00`).getTime()) t = new Date(`${dayOf(new Date(t.getTime() + 86400000))}T08:00:00+03:00`);
    cursor.set(key, new Date(t.getTime() + minutes * 60000));
    return t;
  };
  const [appr] = e.approverUserId ? await db.select({ name: schema.users.name }).from(schema.users).where(and(eq(schema.users.id, e.approverUserId), eq(schema.users.tenantId, user.tenantId))) : [];
  const rows: BulkRow[] = [], skipped: { report_number: string; reason: string }[] = [];
  for (const { r, dur } of reps) {
    const base = { id: r.id, report_number: r.no, old_inspection_date: fmtD(r.inspectionAt), is_filled: r.status !== "pending" };
    if (r.sentAt) { rows.push({ ...base, new_inspection_date: base.old_inspection_date, status: "delivered" }); skipped.push({ report_number: r.no, reason: "delivered" }); continue; }
    if (r.approvedAt) { rows.push({ ...base, new_inspection_date: base.old_inspection_date, status: "approved" }); skipped.push({ report_number: r.no, reason: "approved" }); continue; }
    const set: Partial<typeof R.$inferInsert> = {};
    let insp = r.inspectionAt, note: string | undefined;
    if (e.startAt) { insp = place(String(r.assignedUserId ?? "pool"), dur || 60); set.inspectionAt = insp; }
    if (e.reportDate) {
      if (insp && e.reportDate < dayOf(insp)) note = "Rapor tarihi muayene tarihinden önce olamaz; bu raporda atlanır.";
      else set.reportDate = e.reportDate;
    }
    if (e.nextDate) set.nextInspectionDate = e.nextDate;
    if (e.approverUserId !== undefined) set.approverUserId = e.approverUserId;
    const moved = !!e.startAt && (r.inspectionAt?.getTime() ?? 0) !== insp?.getTime();
    if (apply && Object.keys(set).length) {
      await db.update(R).set(set).where(eq(R.id, r.id));
      await audit({ tenantId: user.tenantId, entityType: "report", entityId: r.id, action: "updated", actorUserId: user.id, meta: { changed: Object.keys(set), bulk: true } });
    }
    rows.push({ ...base, new_inspection_date: fmtD(insp), status: moved ? "moved" : "ok", note });
  }
  const summary = { total: rows.length, moved: rows.filter((x) => x.status === "moved").length, no_slot: 0,
    approved: rows.filter((x) => x.status === "approved").length, delivered: rows.filter((x) => x.status === "delivered").length,
    applies: { report_date: e.reportDate ? fmtDay(e.reportDate) : undefined, next_inspection_date: e.nextDate ? fmtDay(e.nextDate) : undefined, approver_name: appr?.name } };
  if (!apply) return { rows, summary };
  revalidatePath(`/admin/work-orders/${woId}`);
  const n = rows.filter((x) => x.status === "ok" || x.status === "moved").length;
  return { rows, summary, message: `${n} rapor güncellendi.`, skipped_reports: skipped };
}

/** Orijinal /api/work-orders/bulk-send-reports/preview: iş emri başına gönderilecek mi, kime, neden atlanır */
export type WoBulkRow = { id: number; work_order_number: string; will_send: boolean; recipients: string[]; reason?: string; reportIds: number[] };
export async function woBulkPreview(ids: number[]): Promise<{ data: WoBulkRow[]; error?: string }> {
  const user = await requirePerm("work_orders.send_reports");
  if (ids.length > 50) return { data: [], error: "Tek seferde en çok 50 iş emri için gönderim yapılabilir. Seçimi azaltın." };
  const W = schema.workOrders, R = schema.reports;
  const wos = await db.select({ id: W.id, no: W.no, companyId: W.companyId, status: W.status }).from(W).where(and(eq(W.tenantId, user.tenantId), inArray(W.id, ids)));
  const out: WoBulkRow[] = [];
  for (const w of wos) {
    const reps = await db.select({ id: R.id, no: R.no, approvedAt: R.approvedAt }).from(R).where(and(eq(R.workOrderId, w.id), isNull(R.deletedAt)));
    const recipients = await woRecipients([w.id]);
    const notApproved = reps.filter((r) => !r.approvedAt);
    let reason: string | undefined;
    if (w.status === "cancelled") reason = "İş emri iptal edilmiş.";
    else if (!reps.length) reason = "İş emrinde rapor yok.";
    else if (notApproved.length) reason = `${notApproved.length} rapor henüz onaylanmadı; tüm raporlar onaylanmadan gönderilemez: ${notApproved.map((r) => r.no).join(", ")}`;
    else if (!recipients.length) reason = "Firmada kayıtlı alıcı e-posta adresi yok.";
    out.push({ id: w.id, work_order_number: w.no, will_send: !reason, recipients, reason, reportIds: reps.map((r) => r.id) });
  }
  return { data: out };
}

export async function woBulkSend(ids: number[]): Promise<{ message: string; skipped: { work_order_number: string; reason: string }[]; error?: string }> {
  const { data, error } = await woBulkPreview(ids);
  if (error) return { message: "", skipped: [], error };
  let sent = 0; const skipped: { work_order_number: string; reason: string }[] = [];
  for (const r of data) {
    if (!r.will_send) { skipped.push({ work_order_number: r.work_order_number, reason: r.reason ?? "" }); continue; }
    const res = await sendReports(r.reportIds, r.recipients.join(","), "");
    if ("error" in res && res.error) skipped.push({ work_order_number: r.work_order_number, reason: res.error }); else sent++;
  }
  revalidatePath("/admin/work-orders");
  return { message: `${sent} iş emrinin raporları gönderildi.`, skipped };
}
