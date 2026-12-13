import "server-only";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db, schema } from "@/db";
import { nextNumber } from "@/lib/numbering";

export type WoItemInput = {
  productId: number; name: string; isAccredited: boolean; periodMonths: number | null; quantity: number; extraPoints: number; unitPrice: number;
  /** "Görev Atama Önizleme": her rapor için seçilen personel (sırayla); boşsa varsayılan kural */
  assignees?: (number | null)[];
};
export type WoInput = {
  companyId: number; branchId: number | null; contactUserId: number | null; offerId: number | null; isgContractId?: number | null;
  inspectionAddress: string; openedOn: string; startAt: Date; endAt: Date; notes: string | null;
  staff: { userId: number; contractNo: string | null }[]; items: WoItemInput[];
};

const tok = () => randomBytes(24).toString("base64url");
const verify = () => randomBytes(5).toString("hex").toUpperCase();

/** Kalem × adet kadar rapor açar (havuzda; tek personel varsa ona atanır) */
async function createReports(tenantId: number, woId: number, companyId: number, item: { id: number; productId: number }, count: number, assignee: number | null, picks?: (number | null)[]) {
  for (let n = 0; n < count; n++) {
    const who = picks && picks[n] !== undefined ? picks[n] : assignee;
    const no = await nextNumber(tenantId, "report");
    await db.insert(schema.reports).values({
      tenantId, no, workOrderId: woId, workOrderItemId: item.id, productId: item.productId, companyId,
      assignedUserId: who, status: "pending", publicToken: tok(), verifyCode: verify(),
    });
  }
}

export async function createWorkOrder(tenantId: number, userId: number, input: WoInput) {
  const no = await nextNumber(tenantId, "work_order");
  const [wo] = await db.insert(schema.workOrders).values({
    tenantId, no, companyId: input.companyId, branchId: input.branchId, contactUserId: input.contactUserId, offerId: input.offerId,
    isgContractId: input.isgContractId ?? null, inspectionAddress: input.inspectionAddress, openedOn: input.openedOn,
    startAt: input.startAt, endAt: input.endAt, notes: input.notes, createdBy: userId,
  }).returning();
  if (input.staff.length) await db.insert(schema.workOrderStaff).values(input.staff.map((s) => ({ ...s, tenantId, workOrderId: wo.id })));
  const assignee = input.staff.length === 1 ? input.staff[0].userId : null;
  for (const [i, it] of input.items.entries()) {
    const { assignees, ...rest } = it;
    const [row] = await db.insert(schema.workOrderItems).values({ ...rest, unitPrice: it.unitPrice.toFixed(2), tenantId, workOrderId: wo.id, sort: i }).returning();
    await createReports(tenantId, wo.id, input.companyId, { id: row.id, productId: it.productId }, it.quantity, assignee, assignees);
  }
  return wo;
}

/**
 * Düzenleme: başlık/personel güncellenir; kalemler eşitlenir.
 * Adet artarsa yeni rapor açılır; azalırsa yalnız başlatılmamış raporlar silinir (başlamış rapor korunur).
 */
export async function updateWorkOrder(tenantId: number, woId: number, input: WoInput & { itemIds: (number | null)[] }) {
  await db.update(schema.workOrders).set({
    companyId: input.companyId, branchId: input.branchId, contactUserId: input.contactUserId, offerId: input.offerId,
    inspectionAddress: input.inspectionAddress, openedOn: input.openedOn, startAt: input.startAt, endAt: input.endAt, notes: input.notes,
  }).where(eq(schema.workOrders.id, woId));
  await db.delete(schema.workOrderStaff).where(eq(schema.workOrderStaff.workOrderId, woId));
  if (input.staff.length) await db.insert(schema.workOrderStaff).values(input.staff.map((s) => ({ ...s, tenantId, workOrderId: woId })));
  const assignee = input.staff.length === 1 ? input.staff[0].userId : null;

  const existing = await db.select().from(schema.workOrderItems).where(eq(schema.workOrderItems.workOrderId, woId));
  const keepIds = new Set(input.itemIds.filter((x): x is number => !!x));
  const warnings: string[] = [];

  for (const [i, full] of input.items.entries()) {
    const { assignees, ...it } = full;
    const id = input.itemIds[i];
    if (id && existing.some((e) => e.id === id)) {
      await db.update(schema.workOrderItems).set({ ...it, unitPrice: it.unitPrice.toFixed(2), sort: i }).where(eq(schema.workOrderItems.id, id));
      const reports = await db.select({ id: schema.reports.id, status: schema.reports.status }).from(schema.reports)
        .where(and(eq(schema.reports.workOrderItemId, id), isNull(schema.reports.deletedAt))).orderBy(asc(schema.reports.id));
      // başlanmamış raporların ataması önizlemedeki seçime göre güncellenir; başlamış/onaylı raporlar korunur
      if (assignees) for (const [n, r] of reports.entries()) if (r.status === "pending" && n < it.quantity && assignees[n] !== undefined)
        await db.update(schema.reports).set({ assignedUserId: assignees[n] }).where(eq(schema.reports.id, r.id));
      if (it.quantity > reports.length) await createReports(tenantId, woId, input.companyId, { id, productId: it.productId }, it.quantity - reports.length, assignee, assignees?.slice(reports.length));
      else if (it.quantity < reports.length) {
        const removable = reports.filter((r) => r.status === "pending").reverse().slice(0, reports.length - it.quantity);
        if (removable.length) await db.update(schema.reports).set({ deletedAt: new Date() }).where(inArray(schema.reports.id, removable.map((r) => r.id)));
        if (removable.length < reports.length - it.quantity) warnings.push(`${it.name}: başlamış raporlar olduğu için adet tam düşürülemedi.`);
      }
    } else {
      const [row] = await db.insert(schema.workOrderItems).values({ ...it, unitPrice: it.unitPrice.toFixed(2), tenantId, workOrderId: woId, sort: i }).returning();
      await createReports(tenantId, woId, input.companyId, { id: row.id, productId: it.productId }, it.quantity, assignee, assignees);
    }
  }
  for (const e of existing.filter((e) => !keepIds.has(e.id))) {
    const started = await db.select({ n: sql<number>`count(*)::int` }).from(schema.reports)
      .where(and(eq(schema.reports.workOrderItemId, e.id), isNull(schema.reports.deletedAt), sql`${schema.reports.status} <> 'pending'`));
    if (started[0].n > 0) { warnings.push(`${e.name}: başlamış raporu olduğu için kaldırılamadı.`); continue; }
    await db.update(schema.reports).set({ deletedAt: new Date() }).where(eq(schema.reports.workOrderItemId, e.id));
    await db.delete(schema.workOrderItems).where(eq(schema.workOrderItems.id, e.id));
  }
  await refreshProgress(woId);
  return warnings;
}

/** İlerleme % ve durum, raporlara göre yeniden hesaplanır */
export async function refreshProgress(woId: number) {
  const [r] = await db.select({
    total: sql<number>`count(*)::int`,
    done: sql<number>`count(*) filter (where ${schema.reports.status} = 'completed')::int`,
    started: sql<number>`count(*) filter (where ${schema.reports.status} <> 'pending')::int`,
  }).from(schema.reports).where(and(eq(schema.reports.workOrderId, woId), isNull(schema.reports.deletedAt)));
  const [wo] = await db.select({ status: schema.workOrders.status }).from(schema.workOrders).where(eq(schema.workOrders.id, woId));
  if (!wo || wo.status === "cancelled" || wo.status === "sent") return;
  const progress = r.total ? Math.round((r.done / r.total) * 100) : 0;
  const status = r.total && r.done === r.total ? "completed" : r.started > 0 ? "partial" : "not_started";
  await db.update(schema.workOrders).set({ progress, status, completedAt: status === "completed" ? new Date() : null }).where(eq(schema.workOrders.id, woId));
}

export const WO_STATUS = {
  not_started: { label: "Başlanmadı", cls: "bg-gray-100 text-gray-800", icon: "schedule" },
  partial: { label: "Kısmen tamamlandı", cls: "bg-blue-100 text-blue-800", icon: "engineering" },
  completed: { label: "Tamamlandı", cls: "bg-green-100 text-green-800", icon: "task_alt" },
  sent: { label: "Gönderildi", cls: "bg-purple-100 text-purple-800", icon: "send" },
  cancelled: { label: "İptal edildi", cls: "bg-red-100 text-red-800", icon: "block" },
} as const;
