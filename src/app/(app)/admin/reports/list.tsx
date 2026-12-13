import { myOpenReports } from "@/lib/report-scope";
import Link from "next/link";
import { and, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { listParams } from "@/lib/action";
import type { requireUser } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { DtToolbar } from "@/components/ui/dt-toolbar";
import { DPager } from "@/components/ui/data-table";
import { ReportTable, type ReportRow } from "./report-table";

type User = Awaited<ReturnType<typeof requireUser>>;
export type ReportView = "all" | "my" | "pending";
const FILTERS = ["no", "product", "serial", "wo", "company", "assignee", "status"];
/** Orijinal "Süreç Durumu" filtre değerleri */
const STATUS_FILTER: Record<string, ("pending" | "filling" | "inspector_pending" | "approver_pending" | "completed" | "rejected")[]> = {
  draft: ["pending", "filling"], pending_inspector: ["inspector_pending"], pending_approver: ["approver_pending"], approved: ["completed"], rejected: ["rejected"],
};

function scopeOf(user: User, view: ReportView): SQL | undefined {
  const r = schema.reports;
  if (view === "my") return myOpenReports(user.id);
  if (view === "pending") return or(and(eq(r.status, "approver_pending"), eq(r.approverUserId, user.id)), and(eq(r.status, "inspector_pending"), eq(r.assignedUserId, user.id)));
  return user.can("reports.view") ? undefined : eq(r.assignedUserId, user.id);
}

export async function ReportList({ user, view, sp }: { user: User; view: ReportView; sp: Record<string, string | string[] | undefined> }) {
  const { page, pageSize, offset, s } = listParams(sp);
  const T = user.tenantId, r = schema.reports;
  const assignee = alias(schema.users, "assignee");
  const like = (col: Parameters<typeof ilike>[0], k: string) => (s(k) ? ilike(col, `%${s(k)}%`) : undefined);
  const live = and(eq(r.tenantId, T), isNull(r.deletedAt), isNull(r.cancelledAt));
  const where = and(
    live, scopeOf(user, view),
    like(r.no, "no"), like(schema.products.serviceName, "product"),
    s("serial") ? or(ilike(r.equipmentSerial, `%${s("serial")}%`), ilike(r.equipmentLocation, `%${s("serial")}%`)) : undefined,
    like(schema.workOrders.no, "wo"), like(schema.companies.name, "company"), like(assignee.name, "assignee"),
    s("status") && STATUS_FILTER[s("status")!] ? inArray(r.status, STATUS_FILTER[s("status")!]) : undefined,
  );
  const from = () => db.select({ n: count() }).from(r).innerJoin(schema.companies, eq(schema.companies.id, r.companyId))
    .innerJoin(schema.products, eq(schema.products.id, r.productId)).innerJoin(schema.workOrders, eq(schema.workOrders.id, r.workOrderId)).leftJoin(assignee, eq(assignee.id, r.assignedUserId));
  const tabCount = (v: ReportView) => db.select({ n: count() }).from(r).where(and(live, scopeOf(user, v))).then((x) => x[0].n);
  const [rows, [{ n: total }], cAll, cMy, cPending] = await Promise.all([
    db.select({ r, company: schema.companies.name, product: schema.products.serviceName, woNo: schema.workOrders.no, assignee: assignee.name, defaultTpl: schema.products.defaultReportTemplateId })
      .from(r).innerJoin(schema.companies, eq(schema.companies.id, r.companyId)).innerJoin(schema.products, eq(schema.products.id, r.productId))
      .innerJoin(schema.workOrders, eq(schema.workOrders.id, r.workOrderId)).leftJoin(assignee, eq(assignee.id, r.assignedUserId))
      .where(where).orderBy(...(view === "my" ? [desc(r.updatedAt), desc(r.id)] : [desc(r.id)])).limit(pageSize).offset(offset),
    from().where(where), tabCount("all"), tabCount("my"), tabCount("pending"),
  ]);
  const data: ReportRow[] = rows.map((x) => ({
    id: x.r.id, no: x.r.no, created: x.r.createdAt.toISOString(), product: x.product, serial: x.r.equipmentSerial, location: x.r.equipmentLocation, woId: x.r.workOrderId, woNo: x.woNo,
    company: x.company, companyId: x.r.companyId, assignee: x.assignee, assignedUserId: x.r.assignedUserId, status: x.r.status, result: x.r.result,
    approverUserId: x.r.approverUserId, inspectorApproved: !!x.r.inspectorApprovedAt, approved: !!x.r.approvedAt, esigned: x.r.esigned,
    sentAt: x.r.sentAt?.toISOString() ?? null, revised: x.r.revisionNo > 0, defaultTemplateId: x.defaultTpl, revisionNo: x.r.revisionNo,
  }));
  const desc_ = { all: "Tüm raporları görüntüleyin, doldurun ve onaylayın", my: "Size atanmış, üzerinde çalıştığınız raporlar", pending: "Onayınızı bekleyen raporlar" }[view];
  const tabs: { v: ReportView; href: string; icon: string; label: string; n: number; show: boolean }[] = [
    { v: "all", href: "/admin/reports", icon: "description", label: "Tüm Raporlar", n: cAll, show: user.can("reports.view") },
    { v: "my", href: "/admin/reports/my", icon: "person", label: "Benim Raporlarım", n: cMy, show: true },
    { v: "pending", href: "/admin/reports/my-pending", icon: "pending_actions", label: "Onay Bekleyenler", n: cPending, show: true },
  ];
  const params = Object.fromEntries(FILTERS.map((k) => [k, s(k)]));
  return (
    <>
      <Crumbs items={[{ label: "Raporlar", href: "/admin/reports" }, { label: { all: "Tüm Raporlar", my: "Benim Raporlarım", pending: "Onay Bekleyenler" }[view] }]} />
      <div className="space-y-6">
      <div>
      <div className="rounded border border-surface-200 bg-surface-0 p-5 shadow-sm">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <i className="material-icons text-[34px] leading-none text-blue-600">fact_check</i>
            <div><h1 className="text-h3 font-semibold text-text-primary">Muayene Raporları</h1><p className="text-crm text-text-secondary mt-0.5">{desc_}</p></div>
          </div>
          {user.can("reports.download") && <a href={`/admin/reports/export?view=${view}`} title="Rapor listesini Excel (CSV) olarak indir" className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-surface-200 bg-surface-0 px-3.5 py-2 text-sm font-medium text-text-secondary hover:bg-surface-50"><i className="material-icons text-[18px] text-green-600">file_download</i> <span className="hidden sm:inline">Dışa Aktar</span></a>}
        </div>
        <div className="flex flex-wrap gap-2">
          {tabs.filter((t) => t.show).map((t) => (
            <Link key={t.v} href={t.href} className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium ${t.v === view ? "border-brand-600 bg-brand-600 text-white shadow-sm" : "border-surface-200 bg-surface-0 text-text-secondary hover:bg-surface-50"}`}>
              <i className="material-icons text-[18px]">{t.icon}</i> {t.label}
              <span className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-xs font-bold ${t.v === view ? "bg-white/25 text-white" : "bg-surface-100 text-text-secondary"}`}>{t.n}</span>
            </Link>))}
        </div>
      </div>
      </div>
      <div>
      <div className="rounded border border-surface-200 bg-surface-0 shadow-sm">
        <div className="border-b border-surface-200 px-4 py-4 md:px-6"><DtToolbar filterKeys={FILTERS} variant="rp" /></div>
        <ReportTable rows={data} view={view} userId={user.id} perms={{
          create: user.can("reports.create"), del: user.can("reports.delete"), revise: user.can("reports.revise"), release: user.can("reports.release_pool"),
          approve: user.can("reports.approve"), send: user.can("work_orders.send_reports") || user.can("reports.download"),
          labels: user.can("reports.labels"), qr: user.can("reports.qr_codes"), pdf: user.can("reports.download"), externalPdf: user.can("reports.upload_external_pdf"),
        }} />
        <DPager page={page} pageSize={pageSize} total={total} params={params} />
      </div>
      </div>
      </div>
    </>
  );
}
