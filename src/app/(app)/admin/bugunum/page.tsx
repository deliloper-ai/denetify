import Link from "next/link";
import { nit } from "@/lib/nitelik";
import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { localDate } from "@/lib/utils";
import { Crumbs } from "@/components/ui/page-header";
import { OfflineStatus } from "./offline-status";

export const metadata = { title: "Bugünüm" };

export default async function Page() {
  const user = await requirePerm("reports.view_own", "work_orders.view_own");
  const T = user.tenantId, r = schema.reports;
  const myWo = sql`exists (select 1 from work_order_staff s where s.work_order_id = ${nit(r.workOrderId)} and s.user_id = ${user.id})`;
  const live = and(eq(r.tenantId, T), isNull(r.deletedAt), isNull(r.cancelledAt));
  const [counts] = await db.select({
    toFill: sql<number>`count(*) filter (where ${r.assignedUserId} = ${user.id} and ${r.status} in ('pending','filling'))::int`,
    rejected: sql<number>`count(*) filter (where ${r.assignedUserId} = ${user.id} and ${r.status} = 'rejected')::int`,
    pool: sql<number>`count(*) filter (where ${r.assignedUserId} is null and ${r.status} = 'pending')::int`,
    toApprove: sql<number>`count(*) filter (where ${r.approverUserId} = ${user.id} and ${r.status} = 'approver_pending')::int`,
  }).from(r).where(and(live, or(eq(r.assignedUserId, user.id), eq(r.approverUserId, user.id), and(isNull(r.assignedUserId), myWo))));
  const wos = await db.select({ w: schema.workOrders, company: schema.companies.name }).from(schema.workOrders)
    .innerJoin(schema.companies, eq(schema.companies.id, schema.workOrders.companyId))
    .where(and(eq(schema.workOrders.tenantId, T), isNull(schema.workOrders.deletedAt), inArray(schema.workOrders.status, ["not_started", "partial", "completed"]),
      sql`exists (select 1 from work_order_staff s where s.work_order_id = "work_orders"."id" and s.user_id = ${user.id})`))
    .orderBy(asc(schema.workOrders.startAt)).limit(20);
  const reports = wos.length ? await db.select({ r, product: schema.products.serviceName }).from(r).innerJoin(schema.products, eq(schema.products.id, r.productId))
    .where(and(live, inArray(r.workOrderId, wos.map((w) => w.w.id)), or(eq(r.assignedUserId, user.id), isNull(r.assignedUserId)))).orderBy(asc(r.id)) : [];
  const next = reports.find((x) => ["rejected", "filling", "pending"].includes(x.r.status) && x.r.assignedUserId === user.id) ?? reports.find((x) => x.r.status === "pending");
  const nextUrl = next ? (next.r.status === "pending" ? `/admin/reports/${next.r.id}` : `/admin/reports/${next.r.id}/form`) : null;
  // Orijinal: listede yalnız bana atanmış ve henüz bitmemiş raporlar görünür
  const myReports = reports.filter((x) => x.r.assignedUserId === user.id && ["pending", "filling", "rejected"].includes(x.r.status));
  const now = new Date();
  const hour = Number(now.toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/Istanbul" }));
  const greet = hour < 12 ? "Günaydın" : hour < 18 ? "İyi günler" : "İyi akşamlar";
  const t = new Date(`${localDate()}T12:00:00`);
  const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  const DAYS = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
  const btn = "inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500 transition-colors";
  const primary = `${btn} bg-blue-600 hover:bg-blue-700 text-white`;
  const outline = `${btn} border border-gray-300 dark:border-gray-600 text-text-primary dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700`;
  const STAT = [
    ["description", "bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300", "Doldurulacak rapor", counts.toFill],
    ["replay", "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-300", "Düzeltme bekleyen", counts.rejected],
    ["assignment", "bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300", "İş emri", wos.length],
    ["inbox", "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300", "Havuzda bekleyen", counts.pool],
  ] as const;
  const repBadge = (status: string, assigned: boolean) =>
    !assigned ? ["inbox", "Havuzda", "bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"]
      : status === "rejected" ? ["replay", "Düzeltme bekliyor", "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300"]
        : status === "approver_pending" || status === "inspector_pending" ? ["hourglass_top", "Onay bekliyor", "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"]
          : status === "completed" ? ["check_circle", "Tamamlandı", "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"]
            : ["edit_note", "Doldurulmayı bekliyor", "bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"];
  return (
    <div className="min-w-0">
      <Crumbs />
      <div className="mb-6 rounded-xl bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm text-slate-300"><i className="material-icons text-[18px]">event</i> {t.getDate()} {MONTHS[t.getMonth()]} {t.getFullYear()}, {DAYS[t.getDay()]}</p>
            <h1 className="mt-1 break-words text-2xl font-bold sm:text-3xl">{greet}, {user.name.split(" ")[0]}</h1>
            <p className="mt-2 max-w-xl text-sm text-slate-300">Üzerinizdeki iş emirleri, doldurulacak raporlar ve çevrimdışı durumunuz tek ekranda.</p>
          </div>
          <div className="shrink-0 rounded-lg border border-white/15 bg-white/10 p-4 lg:w-96">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">Sıradaki iş</p>
            {next && nextUrl ? (<>
              <p className="mt-1 break-words font-semibold">{next.product}</p>
              <p className="break-words text-xs text-slate-300">{next.r.no} · {wos.find((w) => w.w.id === next.r.workOrderId)?.company}</p>
              <Link href={nextUrl} className={`${primary} mt-3 w-full focus-visible:ring-offset-slate-800`}><i className="material-icons text-[20px]">play_arrow</i> İlk rapora başla</Link>
            </>) : <p className="mt-1 font-semibold">Bekleyen iş yok</p>}
          </div>
        </div>
      </div>
      <h2 className="sr-only">Bugünüm</h2>
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {STAT.map(([icon, cls, label, n]) => (
          <div key={label} className="flex min-w-0 items-center gap-3 rounded-xl border border-surface-200 bg-surface-0 p-4 shadow-sm">
            <i className={`material-icons flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[24px] ${cls}`}>{icon}</i>
            <div className="min-w-0"><dt className="text-xs leading-snug text-text-secondary dark:text-gray-400 sm:text-sm sm:leading-5">{label}</dt><dd className="text-2xl font-bold tabular-nums text-text-primary dark:text-white">{n}</dd></div>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <section className="min-w-0 lg:col-span-2">
          <h2 className="mb-3 text-lg font-semibold text-text-primary dark:text-white">Üzerimdeki iş emirleri</h2>
          {wos.length === 0 && (
            <div className="rounded-xl border border-surface-200 bg-surface-0 px-4 py-10 text-center shadow-sm">
              <i className="material-icons text-4xl text-gray-300">event_available</i>
              <p className="mt-2 text-sm text-text-secondary">Üzerinizde açık iş emri bulunmuyor.</p>
            </div>
          )}
          {wos.map(({ w, company }) => {
            const list = myReports.filter((x) => x.r.workOrderId === w.id);
            return (
              <article key={w.id} className="mb-4 overflow-hidden rounded-xl border border-surface-200 bg-surface-0 shadow-sm">
                <header className="flex items-center gap-3 border-b border-surface-200 bg-surface-50 px-4 py-3">
                  <i className="material-icons shrink-0 text-[22px] text-indigo-600 dark:text-indigo-300">business</i>
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words text-base font-semibold text-text-primary dark:text-white">{company}</h3>
                    <p className="text-xs text-text-secondary dark:text-gray-400">İş emri no: <span className="font-medium">{w.no}</span></p>
                  </div>
                  <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">{list.length} rapor</span>
                </header>
                <ul className="divide-y divide-surface-200">
                  {list.map(({ r: rep, product }) => {
                    const [bi, bl, bc] = repBadge(rep.status, rep.assignedUserId != null);
                    const fill = rep.assignedUserId === user.id && ["pending", "filling", "rejected"].includes(rep.status);
                    return (
                      <li key={rep.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1 basis-56">
                          <p className="break-words text-sm font-medium text-text-primary dark:text-white">{product}</p>
                          <p className="break-words text-xs text-text-secondary dark:text-gray-400">Rapor no: {rep.no}{rep.equipmentLocation ? ` · ${rep.equipmentLocation}` : ""}</p>
                          <span className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${bc}`}><i className="material-icons text-[14px]">{bi}</i>{bl}</span>
                        </div>
                        {fill && <Link href={rep.status === "pending" ? `/admin/reports/${rep.id}` : `/admin/reports/${rep.id}/form`} className={`${primary} w-full sm:w-auto`}><i className="material-icons text-[18px]">play_arrow</i> Doldur</Link>}
                        {rep.assignedUserId == null && <Link href={`/admin/reports/${rep.id}`} className={`${outline} w-full sm:w-auto`}><i className="material-icons text-[18px]">pan_tool</i> Üstlen</Link>}
                        {!fill && rep.assignedUserId != null && <Link href={`/admin/reports/${rep.id}`} className={`${outline} w-full sm:w-auto`}>Görüntüle</Link>}
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </section>
        <aside className="min-w-0 space-y-6">
          <OfflineStatus />
          {counts.pool > 0 && (
            <section className="rounded-xl border border-surface-200 bg-surface-0 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <i className="material-icons flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-[22px] text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">inbox</i>
                <div className="min-w-0"><h2 className="text-base font-semibold text-text-primary dark:text-white">Üstlenebileceğiniz raporlar</h2><p className="mt-1 text-sm text-text-secondary dark:text-gray-400">{counts.pool} rapor havuzda bekliyor. Üstlenmek için listeyi açın.</p></div>
              </div>
              <Link href="/admin/reports/my" className={`${outline} mt-3 w-full`}>Raporlarım listesini aç<i className="material-icons text-[18px]">arrow_forward</i></Link>
            </section>
          )}
          {counts.toApprove > 0 && (
            <section className="rounded-xl border border-surface-200 bg-surface-0 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <i className="material-icons flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[22px] text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">pending_actions</i>
                <div className="min-w-0"><h2 className="text-base font-semibold text-text-primary dark:text-white">Onayınızı bekleyen raporlar</h2><p className="mt-1 text-sm text-text-secondary dark:text-gray-400">{counts.toApprove} rapor onayınızı bekliyor.</p></div>
              </div>
              <Link href="/admin/reports/my-pending" className={`${outline} mt-3 w-full`}>Onay bekleyenleri aç<i className="material-icons text-[18px]">arrow_forward</i></Link>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
