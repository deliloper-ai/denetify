import { and, asc, eq, isNull } from "drizzle-orm";
import { KirintiAdi } from "@/components/shell/kirinti";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { WorkOrderForm } from "../../form";
import { toLocalInput, woFormData } from "../../form-data";
import { companyContext } from "../../../offers/actions";
import { BackBtn, BackBtnLight } from "../../back-btn";

export const metadata = { title: "İş Emri Düzenle" };

export default async function Page({ params, searchParams }: PageProps<"/admin/work-orders/[id]/edit">) {
  const saveAs = (await searchParams).save_as === "1";
  const user = await requirePerm(saveAs ? "work_orders.save_as" : "work_orders.update");
  const id = Number((await params).id);
  const [wo] = await db.select().from(schema.workOrders).where(and(eq(schema.workOrders.id, id), eq(schema.workOrders.tenantId, user.tenantId), isNull(schema.workOrders.deletedAt)));
  if (!wo) notFound();
  const [items, staff, d, ctx, reps] = await Promise.all([
    db.select().from(schema.workOrderItems).where(eq(schema.workOrderItems.workOrderId, id)).orderBy(asc(schema.workOrderItems.sort)),
    db.select().from(schema.workOrderStaff).where(eq(schema.workOrderStaff.workOrderId, id)),
    woFormData(user.tenantId), companyContext(wo.companyId),
    db.select({ item: schema.reports.workOrderItemId, user: schema.reports.assignedUserId }).from(schema.reports)
      .where(and(eq(schema.reports.workOrderId, id), isNull(schema.reports.deletedAt))).orderBy(asc(schema.reports.id)),
  ]);
  return (
    <>
      <KirintiAdi ad={wo.no} />
      <PageHeader title={saveAs ? "İş Emri Farklı Kaydet" : "İş Emri Düzenle"} icon={saveAs ? "content_copy" : "edit"} description={wo.no} back={false}
        crumbs={[{ label: "İş Emirleri", href: "/admin/work-orders" }, { label: "Tüm İş Emirleri", href: "/admin/work-orders" }, { label: wo.no, href: `/admin/work-orders/${id}` }, { label: saveAs ? "Farklı Kaydet" : "Düzenle" }]} actions={saveAs ? <BackBtn href={`/admin/work-orders/${id}`} /> : <BackBtnLight href={`/admin/work-orders/${id}`} />} />
      <WorkOrderForm {...d} saveAs={saveAs} initialCtx={ctx} init={{
        id, companyId: wo.companyId, branchId: wo.branchId, contactUserId: wo.contactUserId, offerId: saveAs ? null : wo.offerId,
        inspectionAddress: wo.inspectionAddress, openedOn: wo.openedOn, startAt: toLocalInput(wo.startAt), endAt: toLocalInput(wo.endAt), notes: wo.notes,
        staff: staff.map((s) => ({ userId: s.userId, contractNo: s.contractNo })),
        items: items.map((i) => ({ id: i.id, productId: i.productId, name: i.name, isAccredited: i.isAccredited, periodMonths: i.periodMonths, quantity: i.quantity, extraPoints: i.extraPoints, unitPrice: Number(i.unitPrice),
          assignees: saveAs ? undefined : reps.filter((r) => r.item === i.id).map((r) => r.user) })),
      }} />
    </>
  );
}
