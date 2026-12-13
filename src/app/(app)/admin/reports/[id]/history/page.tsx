import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { formatDate } from "@/lib/utils";
import { Crumbs } from "@/components/ui/page-header";
import { History, historyRows } from "@/components/history";

const RES: Record<string, [string, string, string]> = { suitable: ["Uygun", "bg-green-100 text-green-800", "check_circle"], conditional: ["Şartlı uygun", "bg-amber-100 text-amber-800", "warning"], unsuitable: ["Uygun değil", "bg-red-100 text-red-800", "cancel"] };
const ST: Record<string, [string, string, string]> = {
  pending: ["Başlamadı", "bg-gray-100 text-gray-700", "radio_button_unchecked"], filling: ["Dolduruluyor", "bg-blue-100 text-blue-800", "edit_note"],
  inspector_pending: ["Muayeneci onayı bekliyor", "bg-amber-100 text-amber-800", "hourglass_top"], approver_pending: ["Onay bekliyor", "bg-orange-100 text-orange-800", "pending_actions"],
  completed: ["Onaylandı", "bg-green-100 text-green-800", "verified"], rejected: ["Reddedildi", "bg-red-100 text-red-800", "block"],
};

export async function generateMetadata({ params }: PageProps<"/admin/reports/[id]/history">) {
  const [r] = await db.select({ no: schema.reports.no }).from(schema.reports).where(eq(schema.reports.id, Number((await params).id)));
  return { title: r ? `İşlem Geçmişi | ${r.no}` : "İşlem Geçmişi" };
}

export default async function Page({ params }: PageProps<"/admin/reports/[id]/history">) {
  const user = await requirePerm("reports.view", "reports.view_own");
  const id = Number((await params).id);
  const a = alias(schema.users, "a");
  const [w] = await db.select({ r: schema.reports, company: schema.companies.name, product: schema.products.serviceName, inspector: a.name }).from(schema.reports)
    .innerJoin(schema.companies, eq(schema.companies.id, schema.reports.companyId)).innerJoin(schema.products, eq(schema.products.id, schema.reports.productId))
    .leftJoin(a, eq(a.id, schema.reports.assignedUserId))
    .where(and(eq(schema.reports.id, id), eq(schema.reports.tenantId, user.tenantId), isNull(schema.reports.deletedAt)));
  if (!w) notFound();
  if (!user.can("reports.view") && w.r.assignedUserId !== user.id) notFound();
  const rows = await historyRows(user.tenantId, "report", id);
  const res = RES[w.r.result], st = ST[w.r.status];
  const info: [string, string, React.ReactNode][] = [
    ["tag", "Rapor No", w.r.no], ["inventory_2", "Konu", w.product], ["person", "Muayeneci", w.inspector ?? "-"],
    ["event", "Muayene Tarihi", w.r.inspectionAt ? formatDate(w.r.inspectionAt) : w.r.reportDate ? formatDate(w.r.reportDate) : "-"], ["history", "Toplam İşlem", `${rows.length} kayıt`],
  ];
  return (
    <div className="space-y-6 pb-10">
      <Crumbs items={[{ label: "Raporlar", href: "/admin/reports" }, { label: w.r.no, href: `/admin/reports/${id}` }, { label: "İşlem Geçmişi" }]} />
      <div className="rounded border border-surface-200 bg-surface-0 p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-600 to-slate-800 text-white shadow"><span className="material-icons text-[26px]">timeline</span></div>
            <div className="min-w-0"><h1 className="truncate text-xl font-semibold text-text-primary">İşlem Geçmişi</h1><p className="truncate text-sm text-text-muted">{w.r.no} · {w.company}</p></div>
          </div>
          <Link href={`/admin/reports/${id}`} className="inline-flex flex-shrink-0 items-center gap-1.5 rounded border border-surface-200 bg-surface-0 px-4 py-2 text-sm font-medium text-text-secondary hover:bg-surface-50"><span className="material-icons text-base">arrow_back</span> Rapora Dön</Link>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <div className="rounded border border-surface-200 bg-surface-0 p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-text-primary"><span className="material-icons text-base text-blue-600">info</span> Rapor Özeti</h3>
            <div className="mb-4 flex flex-wrap gap-1.5">
              {res && <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${res[1]}`}><span className="material-icons text-[14px]">{res[2]}</span>{res[0]}</span>}
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${st[1]}`}><span className="material-icons text-[14px]">{st[2]}</span>{st[0]}</span>
            </div>
            <dl className="divide-y divide-surface-100 text-sm">
              {info.map(([ic, k, v], i) => (
                <div key={k} className={`flex items-center justify-between gap-3 py-2 ${i === info.length - 1 ? "border-t border-surface-200" : ""}`}>
                  <dt className="flex items-center gap-2 text-text-muted"><span className="material-icons text-[16px] text-text-muted/70">{ic}</span>{k}</dt>
                  <dd className="text-right font-semibold text-text-primary">{v}</dd></div>))}
            </dl>
          </div>
        </div>
        <div className="rounded border border-surface-200 bg-surface-0 p-6 shadow-sm lg:col-span-2">
          <History bare tenantId={user.tenantId} entityType="report" entityId={id} rows={rows} />
        </div>
      </div>
    </div>
  );
}
