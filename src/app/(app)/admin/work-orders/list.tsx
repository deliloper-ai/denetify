import Link from "next/link";
import { and, count, desc, eq, gte, ilike, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { listParams } from "@/lib/action";
import { WO_STATUS } from "@/lib/work-orders";
import { formatDate, formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { DEmpty, DFh, DTable } from "@/components/ui/data-table";
import { SelectFilter, TextFilter } from "@/components/ui/col-filter";
import { RowMenu, type MenuItem } from "@/components/ui/row-menu";
import { cloneWorkOrder, deleteWorkOrder } from "./actions";
import { HeadCheck, RowCheck, WoSelection } from "./wo-bulk";

const FILTERS = ["no", "company", "staff", "from", "to", "status"];
const th = "px-2 py-3 text-xs font-medium uppercase tracking-wider text-text-muted";

/** Orijinal iş emri listesi — "Tüm İş Emirleri" ve "Benim İş Emirlerim" */
const WF = "column-filter-input w-full min-w-0 px-2 py-1.5 text-xs font-normal normal-case border border-surface-200 rounded bg-surface-0 text-text-primary placeholder:text-text-muted focus:ring-1 focus:ring-brand-600";
const WD = "column-filter-input w-full min-w-[112px] px-2 py-1.5 text-xs font-normal normal-case border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-1 focus:ring-blue-500";
const WS = "column-filter-select block w-full px-2 py-1.5 text-xs font-normal normal-case border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-1 focus:ring-blue-500 max-w-[145px] mx-auto";

export async function WorkOrderList({ mine, sp }: { mine: boolean; sp: Record<string, string | string[] | undefined> }) {
  const user = await requirePerm("work_orders.view", "work_orders.view_own");
  const own = mine || !user.can("work_orders.view");
  const { page, pageSize, offset, s } = listParams(sp);
  const T = user.tenantId, w = schema.workOrders;
  const f = Object.fromEntries(FILTERS.map((k) => [k, s(k)])) as Record<string, string | undefined>;
  const where = and(
    eq(w.tenantId, T), isNull(w.deletedAt),
    own ? sql`exists (select 1 from work_order_staff s where s.work_order_id = "work_orders"."id" and s.user_id = ${user.id})` : undefined,
    f.no ? ilike(w.no, `%${f.no}%`) : undefined, f.company ? ilike(schema.companies.name, `%${f.company}%`) : undefined,
    f.staff ? sql`exists (select 1 from work_order_staff s join users u on u.id = s.user_id where s.work_order_id = "work_orders"."id" and u.name ilike ${`%${f.staff}%`})` : undefined,
    f.status && f.status in WO_STATUS ? eq(w.status, f.status as "partial") : undefined,
    f.from ? gte(w.openedOn, f.from) : undefined, f.to ? lte(w.openedOn, f.to) : undefined,
  );
  const [rows, [{ total }]] = await Promise.all([
    db.select({
      w, company: schema.companies.name,
      staff: sql<string[] | null>`(select array_agg(u.name order by u.name) from work_order_staff s join users u on u.id = s.user_id where s.work_order_id = "work_orders"."id")`,
      reports: sql<number>`(select count(*)::int from reports r where r.work_order_id = "work_orders"."id" and r.deleted_at is null)`,
    }).from(w).innerJoin(schema.companies, eq(schema.companies.id, w.companyId)).where(where).orderBy(desc(w.id)).limit(pageSize).offset(offset),
    db.select({ total: count() }).from(w).innerJoin(schema.companies, eq(schema.companies.id, w.companyId)).where(where),
  ]);

  const menu = (r: (typeof rows)[number]): MenuItem[] => {
    const id = r.w.id, live = r.w.status !== "cancelled";
    const it: MenuItem[] = [
      { href: `/admin/work-orders/${id}`, icon: "visibility", label: "Görüntüle", iconClass: "text-blue-600" },
      { href: `/admin/work-orders/${id}/history`, icon: "history", label: "İşlem Geçmişi", iconClass: "text-purple-600", hover: "hover:bg-purple-50" },
    ];
    if (user.can("work_orders.update") && live) it.push({ href: `/admin/work-orders/${id}/edit`, icon: "edit", label: "Düzenle", iconClass: "text-green-600" });
    if (user.can("work_orders.create")) it.push(
      { href: `/admin/work-orders/${id}/edit?save_as=1`, icon: "content_copy", label: "Farklı Kaydet", iconClass: "text-blue-600" },
      { kind: "action", run: cloneWorkOrder.bind(null, id), icon: "file_copy", label: "Onay İçin Klonla", iconClass: "text-orange-600", hover: "hover:bg-orange-50",
        confirm: { title: "Onay İçin İş Emrini Klonla", text: "Rapor cevapları yeni rapor numaralarıyla kopyalanacak ve e-imza/onay bekleyenlere alınacak. Eski e-imzalar ve PDF dosyaları kopyalanmaz. Devam edilsin mi?", ok: "Klonla", cancel: "İptal", tone: "warning" } },
    );
    it.push({ kind: "divider" },
      { kind: "event", event: "wo-download", detail: { url: `/api/work-orders/${id}/summary-pdf`, file: `${r.w.no}-ozet-rapor.pdf`, err: "Özet rapor" }, icon: "", label: "Özet İndir", hover: "hover:bg-indigo-50" },
      { kind: "event", event: "wo-download", detail: { url: `/api/work-orders/${id}/field-form-pdf`, file: `${r.w.no}-saha-formu.pdf`, err: "Saha formu" }, icon: "", label: "Saha Formu İndir", hover: "hover:bg-indigo-50" });
    if (user.can("work_orders.update") && live) it.push({ kind: "divider" }, { kind: "event", event: "wo-cancel", detail: { id, no: r.w.no }, icon: "block", label: "İptal Et", danger: true });
    if (user.can("work_orders.delete")) it.push({ kind: "divider" }, { kind: "action", run: deleteWorkOrder.bind(null, id), icon: "delete", label: "Sil", danger: true,
      confirm: { title: "İş Emrini Sil", text: "Bu iş emrini silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.", ok: "Sil", cancel: "İptal", tone: "danger" } });
    return it;
  };

  return (
    <div className="space-y-6">
      <PageHeader title={own ? "Benim İş Emirlerim" : "İş Emirleri"} icon={own ? "person" : "assignment"}
        description={own ? "Size atanan iş emirlerini görüntüleyin" : "Tüm iş emirlerini görüntüleyin ve yönetin"}
        crumbs={[{ label: "İş Emirleri", href: "/admin/work-orders" }, { label: own ? "Benim İş Emirlerim" : "Tüm İş Emirleri" }]} back={false} cls={{ wrap: "", right: "flex flex-col sm:flex-row gap-2" }}
        actions={user.can("work_orders.create") && <Link href="/admin/work-orders/create" className="hidden sm:flex bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded items-center transition-colors"><span className="material-icons text-base mr-2" aria-hidden="true">add</span> Yeni İş Emri </Link>} />
      <WoSelection ids={rows.map((r) => r.w.id)} canSend={user.can("work_orders.send_reports")}>
        <div>
        <DTable variant="wo" filterKeys={FILTERS} pager={{ page, pageSize, total, params: f }}>
          <thead className="border-b border-surface-200 bg-surface-50">
            <tr>
              <th className="w-10 px-2 py-3 text-center sm:px-4"><HeadCheck /></th>
              <th className={`${th} min-w-[130px] whitespace-nowrap px-4 text-left`}>İş Emri No</th>
              <th className={`${th} hidden w-[20%] min-w-[140px] text-left lg:table-cell`}>Firma</th>
              <th className={`${th} hidden text-left lg:table-cell`}>Personel</th>
              <th className={`${th} hidden text-center lg:table-cell`}>Tarih</th>
              <th className={`${th} hidden px-4 text-center sm:table-cell`}>Durum</th>
              <th className={`${th} hidden w-36 text-center lg:table-cell`}>İlerleme</th>
              <th className={`${th} hidden text-center 2xl:table-cell`}>Rapor</th>
              <th className={`${th} min-w-[96px] px-4 text-center lg:sticky lg:right-0 lg:bg-surface-50 lg:px-2`}>İşlemler</th>
            </tr>
            <tr className="hidden border-t border-gray-200 bg-surface-50/40 lg:table-row">
              <DFh raw className="px-2 sm:px-4" />
              <DFh raw className="px-2"><TextFilter cls={WF} name="no" placeholder="No ara..." /></DFh>
              <DFh raw className="px-2"><TextFilter cls={WF} name="company" placeholder="Firma ara..." /></DFh>
              <DFh raw className="px-2"><TextFilter cls={WF} name="staff" placeholder="Personel..." /></DFh>
              <DFh raw className="px-2 text-center"><div className="mx-auto grid max-w-[150px] grid-cols-1 gap-1"><TextFilter cls={WD} type="date" name="from" title="Başlangıç tarihi" placeholder="Başlangıç tarihi" /><TextFilter cls={WD} type="date" name="to" title="Bitiş tarihi" placeholder="Bitiş tarihi" /></div></DFh>
              <DFh raw className="px-2 text-center"><SelectFilter cls={WS} name="status" options={Object.entries(WO_STATUS).map(([value, v]) => ({ value, label: v.label }))} /></DFh>
              <DFh raw className="px-2 lg:bg-surface-50" /><DFh raw className="hidden 2xl:table-cell px-2" /><DFh raw className="px-2 lg:bg-surface-50" />
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-200 bg-surface-0">
            {rows.length === 0 && <DEmpty cols={9} icon="assignment" title="İş emri bulunamadı" text="Arama kriterlerinize uygun iş emri bulunamadı." />}
            {rows.map((r) => {
              const st = WO_STATUS[r.w.status];
              const label = r.w.status === "partial" ? `${st.label} (%${r.w.progress})` : st.label;
              return (
                <tr key={r.w.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                  <td className="w-10 px-2 py-3 text-center sm:px-4"><RowCheck id={r.w.id} /></td>
                  <td className="px-2 py-3 sm:px-4"><div className="flex min-w-0 items-center"><span className="material-icons mr-2 flex-shrink-0 text-[20px] text-blue-600">assignment</span>
                    <Link href={`/admin/work-orders/${r.w.id}`} className="whitespace-nowrap text-sm font-medium text-blue-600 hover:underline" title={r.w.no}>{r.w.no}</Link></div></td>
                  <td className="hidden px-2 py-3 lg:table-cell"><Link href={`/admin/companies/${r.w.companyId}`} className="line-clamp-2 break-words text-sm text-blue-600 hover:underline" title={r.company}>{r.company}</Link></td>
                  <td className="hidden px-2 py-3 lg:table-cell"><div className="flex flex-col gap-0.5">{(r.staff ?? []).map((n) => (
                    <span key={n} className="inline-flex w-fit items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-800"><span className="material-icons text-[11px]">person</span>{n}</span>))}</div></td>
                  <td className="hidden px-2 py-3 text-center lg:table-cell"><div className="text-sm text-gray-900 dark:text-white">{formatDate(r.w.openedOn)}</div><div className="text-[10px] font-bold uppercase text-text-muted">{formatDateTime(r.w.createdAt)}</div></td>
                  <td className="hidden px-4 py-3 text-center sm:table-cell"><div className="flex flex-col items-center gap-1">
                    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}><span className="material-icons text-[14px]">{st.icon}</span><span>{label}</span></span></div></td>
                  <td className="hidden px-2 py-3 text-center lg:table-cell"><div className="flex items-center justify-center gap-1.5"><div className="max-w-[110px] flex-1">
                    <div className="h-2 w-full rounded-full bg-gray-200"><div className={`h-2 rounded-full ${r.w.progress >= 100 ? "bg-green-500" : "bg-blue-500"}`} style={{ width: `${r.w.progress}%` }} /></div>
                    <span className="text-xs text-gray-500">%{r.w.progress}</span></div></div></td>
                  <td className="hidden px-2 py-3 text-center 2xl:table-cell"><span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-1 text-xs font-medium text-gray-800">{r.reports} rapor</span></td>
                  <td className="px-1 py-3 text-center sm:px-4 lg:sticky lg:right-0 lg:bg-surface-0 lg:px-2 lg:shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)]">
                    <div className="flex items-center justify-center gap-0.5">
                      {user.can("work_orders.update") && r.w.status !== "cancelled" && <Link href={`/admin/work-orders/${r.w.id}/edit`} title="Düzenle" aria-label="Düzenle" className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-600"><span className="material-icons text-[18px] text-green-600 dark:text-green-400" aria-hidden="true">edit</span></Link>}
                      <RowMenu variant="wo" items={menu(r)} />
                    </div></td>
                </tr>
              );
            })}
          </tbody>
        </DTable>
        </div>
      </WoSelection>
    </div>
  );
}
