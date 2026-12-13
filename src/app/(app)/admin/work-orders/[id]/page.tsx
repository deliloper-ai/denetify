import { and, asc, eq, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { WO_STATUS } from "@/lib/work-orders";
import { KirintiAdi } from "@/components/shell/kirinti";
import { IsEmriDetay } from "@/components/is-emri/detay";

export const metadata = { title: "İş Emri Detayı" };

/* Orijinal WorkOrder modelinin rozetleri (status_badge / progress_status_badge) */
const RENK: Record<string, string> = {
  not_started: "bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-gray-200", partial: "bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200",
  completed: "bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200", sent: "bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200",
  cancelled: "bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200",
};
const rozet = (durum: keyof typeof WO_STATUS, metin: string, nowrap: boolean) => {
  return `<span class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full ${nowrap ? "whitespace-nowrap " : ""}${RENK[durum]}"><span class="material-icons text-[14px]">${WO_STATUS[durum].icon}</span><span>${metin}</span></span>`;
};
/* rapor durumu → orijinal approval_status */
const ONAY: Record<string, string> = { pending: "draft", filling: "draft", inspector_pending: "pending", approver_pending: "pending", completed: "approved", rejected: "rejected" };
const iso = (d: Date | null) => (d ? d.toISOString().replace(/\.\d{3}Z$/, ".000000Z") : null);
const gun = (v: string | null) => (v ? new Date(`${v}T00:00:00+03:00`).toISOString().replace(/\.\d{3}Z$/, ".000000Z") : null);

export default async function Page({ params }: PageProps<"/admin/work-orders/[id]">) {
  const user = await requirePerm("work_orders.view", "work_orders.view_own");
  const id = Number((await params).id);
  const T = user.tenantId;
  const contact = alias(schema.users, "contact"), creator = alias(schema.users, "creator"), assignee = alias(schema.users, "assignee");
  const [row] = await db.select({ w: schema.workOrders, company: schema.companies, branch: schema.companyBranches, contact: { id: contact.id, name: contact.name }, creator: { id: creator.id, name: creator.name }, offer: schema.offers })
    .from(schema.workOrders).innerJoin(schema.companies, eq(schema.companies.id, schema.workOrders.companyId))
    .leftJoin(schema.companyBranches, eq(schema.companyBranches.id, schema.workOrders.branchId))
    .leftJoin(contact, eq(contact.id, schema.workOrders.contactUserId)).leftJoin(creator, eq(creator.id, schema.workOrders.createdBy))
    .leftJoin(schema.offers, eq(schema.offers.id, schema.workOrders.offerId))
    .where(and(eq(schema.workOrders.id, id), eq(schema.workOrders.tenantId, T), isNull(schema.workOrders.deletedAt)));
  if (!row) notFound();
  const { w } = row;
  const [staff, items, reports] = await Promise.all([
    db.select({ id: schema.users.id, name: schema.users.name, email: schema.userEmails.email, contract_id: schema.workOrderStaff.contractNo }).from(schema.workOrderStaff)
      .innerJoin(schema.users, eq(schema.users.id, schema.workOrderStaff.userId))
      .leftJoin(schema.userEmails, and(eq(schema.userEmails.userId, schema.users.id), eq(schema.userEmails.isPrimary, true)))
      .where(eq(schema.workOrderStaff.workOrderId, id)).orderBy(asc(schema.workOrderStaff.id)),
    db.select({ i: schema.workOrderItems, code: schema.products.serviceCode }).from(schema.workOrderItems).innerJoin(schema.products, eq(schema.products.id, schema.workOrderItems.productId))
      .where(eq(schema.workOrderItems.workOrderId, id)).orderBy(asc(schema.workOrderItems.sort), asc(schema.workOrderItems.id)),
    db.select({ r: schema.reports, p: schema.products, a: { id: assignee.id, name: assignee.name }, item: schema.workOrderItems }).from(schema.reports)
      .innerJoin(schema.products, eq(schema.products.id, schema.reports.productId)).leftJoin(assignee, eq(assignee.id, schema.reports.assignedUserId))
      .leftJoin(schema.workOrderItems, eq(schema.workOrderItems.id, schema.reports.workOrderItemId))
      .where(and(eq(schema.reports.workOrderId, id), isNull(schema.reports.deletedAt))).orderBy(asc(schema.reports.id)),
  ]);
  if (!user.can("work_orders.view") && !staff.some((s) => s.id === user.id)) notFound();

  const st = WO_STATUS[w.status];
  const ilerlemeMetni = w.status === "partial" ? `${st.label} (%${w.progress})` : st.label;
  const fiyat = (n: string | number) => Number(n).toFixed(2);
  // orijinal is_ready: tüm raporlar onaylanmış → "Raporları Gönder" görünür
  const hazir = w.status !== "cancelled" && reports.length > 0 && reports.every((x) => !!x.r.approvedAt);
  const veri = {
    id: w.id, created_by: w.createdBy, company_id: w.companyId, company_branch_id: w.branchId, company_official_id: w.contactUserId,
    inspection_address: w.inspectionAddress, offer_id: w.offerId, work_order_number: w.no, work_order_date: gun(w.openedOn),
    start_date: iso(w.startAt), end_date: iso(w.endAt), completed_date: iso(w.completedAt),
    reports_sent_at: iso(reports.reduce<Date | null>((m, x) => (x.r.sentAt && (!m || x.r.sentAt > m) ? x.r.sentAt : m), null)),
    assigned_personnel: staff.map((s) => ({ user_id: s.id, contract_id: s.contract_id })),
    items: items.map(({ i, code }) => ({ product_id: i.productId, name: i.name, service_code: code, quantity: i.quantity, unit_price: Number(i.unitPrice), has_multiple_points: i.extraPoints > 0,
      is_accredited: i.isAccredited, additional_point_price: 0, additional_points: i.extraPoints, control_period: i.periodMonths, total: Number(i.unitPrice) * i.quantity })),
    notes: w.notes, created_at: iso(w.createdAt), updated_at: iso(w.updatedAt), deleted_at: null,
    cancelled_at: null, cancelled_by: null, cancel_reason: w.cancelReason,
    status: w.status, status_text: st.label, status_badge: rozet(w.status, st.label, false),
    completion_percentage: w.progress, progress_status: w.status, progress_status_text: ilerlemeMetni, progress_status_badge: rozet(w.status, ilerlemeMetni, true), result_badge: "",
    is_ready: hazir && user.can("work_orders.send_reports"),
    assigned_users: staff,
    company: { id: row.company.id, name: row.company.name, trade_name: row.company.tradeTitle, city: row.company.city, logo_url: null },
    branch: row.branch ? { id: row.branch.id, name: row.branch.name, is_headquarters: false } : null,
    company_official: row.contact?.id ? { id: row.contact.id, name: row.contact.name } : null,
    creator: row.creator?.id ? { id: row.creator.id, name: row.creator.name } : null,
    offer: row.offer ? { id: row.offer.id, offer_number: row.offer.no, total: row.offer.total, status: row.offer.status, offer_date: row.offer.offerDate, valid_until: row.offer.validUntil } : null,
    reports: reports.map(({ r, p, a, item }) => ({
      id: r.id, work_order_id: r.workOrderId, report_number: r.no, name: item?.name ?? p.serviceName, service_code: null, // orijinalde rapor satırının kendi kodu (boş)
      quantity: 1,
      unit_price: fiyat(item?.unitPrice ?? 0), total: fiyat(item?.unitPrice ?? 0), result: r.result, approval_status: ONAY[r.status],
      assigned_user_id: r.assignedUserId, report_template_id: r.templateVersionId ?? p.defaultReportTemplateId, product_id: r.productId,
      pdf_status: r.pdfFileId ? "ready" : null, pdf_path: null, created_at: iso(r.createdAt),
      product: { id: p.id, service_name: p.serviceName, is_accredited: item?.isAccredited ?? false }, assigned_user: a?.id ? { id: a.id, name: a.name } : null,
    })),
  };
  return (
    <>
      <KirintiAdi ad={w.no} />
      <IsEmriDetay id={id} veri={veri} benId={user.id}
        gizle={{ gonder: !user.can("work_orders.send_reports"), duzenle: !user.can("work_orders.update") || w.status === "cancelled" }} />
    </>
  );
}
