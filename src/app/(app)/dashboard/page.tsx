import type { Metadata } from "next";
import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { formatDate, localDate } from "@/lib/utils";
import { Crumbs } from "@/components/ui/page-header";
import { dashboardData, shiftMonth, TR_MONTHS } from "./data";
import { TrendChart } from "./trend-chart";
import { MonthSelect } from "./month-select";
import { PortalSayfa } from "@/components/portal/sayfa";
import { portalPanoHtml } from "@/lib/portal/pano";
import { CustomizeButton, DashboardShell, W } from "./customize";

export const metadata: Metadata = { title: "Gösterge Paneli" };

const DAYS = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const tl = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 0 });
const ago = (d: Date) => {
  const s = Math.max(0, (Date.now() - +d) / 1000);
  if (s < 60) return "az önce"; if (s < 3600) return `${Math.floor(s / 60)} dakika önce`; if (s < 86400) return `${Math.floor(s / 3600)} saat önce`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)} gün önce`; return formatDate(d);
};

function Dot({ c }: { c: string }) { return <span className={`h-2 w-2 rounded-full ${c}`} />; }
function Row({ c, label, value, valueClass = "text-text-primary" }: { c: string; label: string; value: number; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <div className="flex items-center gap-2"><Dot c={c} /><span className="text-text-secondary">{label}</span></div>
      <span className={`font-medium ${valueClass}`}>{value}</span>
    </div>
  );
}
function Head({ icon, iconClass = "text-brand-600 dark:text-brand-400", title, right, ince = false }: { icon?: string; iconClass?: string; title: string; right?: React.ReactNode; ince?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-surface-200 px-4 py-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-text-secondary">{icon && <span className={`material-icons text-[18px] ${iconClass}`}>{icon}</span>} {title}</h2>
      {right && <span className={ince ? "text-xs text-text-muted" : "text-xs font-medium text-text-muted"}>{right}</span>}
    </div>
  );
}
function Empty({ icon = "check_circle", iconClass = "text-green-500 dark:text-green-400", text }: { icon?: string; iconClass?: string; text: string }) {
  return <div className="px-4 py-8 text-center"><span className={`material-icons text-3xl ${iconClass}`}>{icon}</span><p className="mt-2 text-sm text-text-muted">{text}</p></div>;
}
const card = "rounded-lg border border-surface-200 bg-surface-0";

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const user = await requirePerm("dashboard.view");
  // firma yetkilisi: orijinal my-dashboard gövdesi + kart stilleri (my-dashboard-D8zYgQ8K.css)
  if (user.kind === "company") return <><link rel="stylesheet" href="/build/assets/my-dashboard-D8zYgQ8K.css" precedence="default" /><PortalSayfa html={await portalPanoHtml(user)} /></>;
  const today = localDate();
  const ay = String((await searchParams).kpi_month ?? "");
  const ym = /^\d{4}-\d{2}$/.test(ay) ? ay : today.slice(0, 7);
  const d = await dashboardData(user.tenantId, user.id, ym);
  const monthLabel = (m: string) => `${TR_MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
  const monthOpts = Array.from({ length: 24 }, (_, i) => shiftMonth(today.slice(0, 7), -i)).map((m) => ({ value: m, label: monthLabel(m) }));
  const t = new Date(`${today}T12:00:00`);
  const devTotal = Object.values(d.devices).reduce((a, b) => a + (b ?? 0), 0);
  const vehTotal = Object.values(d.vehicles).reduce((a, b) => a + (b ?? 0), 0);
  const offTotal = Object.values(d.offers).reduce((a, b) => a + (b ?? 0), 0);
  const woTotal = d.wo.open + d.wo.partial + d.wo.doneMonth;
  const repTotal = d.reports.draft + d.reports.waiting + d.reports.done + d.reports.rejected;
  const maxC = Math.max(1, ...d.topCompanies.map((c) => c.n)), maxS = Math.max(1, ...d.topStaff.map((c) => c.n));
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const can = user.can;

  return (
    <DashboardShell>
      <Crumbs />
      <div className="relative mb-6 rounded-lg bg-gradient-to-r from-slate-700 to-slate-900 p-5 text-white">
        <div className="pr-32 sm:pr-40">
          <h1 className="text-lg font-semibold leading-tight">Hoş Geldiniz</h1>
          <p className="mt-1 text-sm text-slate-300">{t.getDate()} {TR_MONTHS[t.getMonth()]} {t.getFullYear()}, {DAYS[t.getDay()]}</p>
        </div>
        <CustomizeButton />
      </div>
      {/* orijinalde widget alanının başında 21px'lik boş satır kutusu var */}
      <div className="mb-6 flex flex-col pt-[21px] [&>:last-child]:mb-0">
        <W id="quick" className="mb-6">
          <h2 className="mb-2 ml-1 text-xs font-semibold uppercase tracking-wider text-text-muted">Hızlı Aksiyonlar</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {([["/admin/offers/create", "note_add", "Yeni Teklif", "offers.create"], ["/admin/work-orders/create", "add_task", "Yeni İş Emri", "work_orders.create"], ["/admin/companies/create", "add_business", "Yeni Firma", "companies.create"], ["/admin/users/create", "person_add", "Yeni Personel", "users.create"]] as const)
              .filter(([, , , p]) => can(p)).map(([href, icon, label]) => (
                <Link key={href} href={href} className="group relative rounded-lg border border-surface-200 bg-surface-0 p-4 pr-8 transition-all hover:border-blue-500 hover:shadow-sm dark:hover:border-blue-400">
                  <div className="flex items-center gap-3">
                    <span className="material-icons text-[26px] text-brand-600 transition-transform group-hover:scale-105 dark:text-brand-400">{icon}</span>
                    <span className="text-sm font-semibold text-text-primary">{label}</span>
                  </div>
                  <span className="material-icons absolute right-2 top-2 text-[16px] text-gray-300 transition-colors group-hover:text-blue-500 dark:text-gray-500">arrow_forward</span>
                </Link>
              ))}
          </div>
        </W>
        <W id="summary" className="mb-6">
          <div className={`${card} p-5`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-text-secondary"><span className="material-icons text-[18px] text-brand-600 dark:text-brand-400">leaderboard</span> Aylık Özet — {monthLabel(ym)}</h2>
              <label className="flex items-center gap-2 text-xs text-text-muted"><span className="material-icons text-[16px]">calendar_month</span><span className="sr-only">Özet ayı</span><MonthSelect value={ym} options={monthOpts} /></label>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {([["Teklif", d.month.offers], ["İş Emri", d.month.wos], ["Rapor", d.month.reports]] as const).map(([l, n]) => (
                <div key={l} className="rounded-lg border border-surface-200 bg-surface-50 p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">{l}</p><p className="mt-0.5 text-2xl font-bold text-text-primary">{n}</p></div>
              ))}
              <div className="rounded-lg border border-surface-200 bg-surface-50 p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">Tamamlanma</p><p className="mt-0.5 text-2xl font-bold text-brand-700 dark:text-brand-400">%{pct(d.month.woDone, d.month.wos)}</p><p className="text-[10px] text-text-muted">{d.month.woDone} / {d.month.wos} iş emri</p></div>
              <div className="rounded-lg border border-surface-200 bg-surface-50 p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">Onay Oranı</p><p className="mt-0.5 text-2xl font-bold text-brand-700 dark:text-brand-400">%{pct(d.month.repDone, d.month.reports)}</p><p className="text-[10px] text-text-muted">{d.month.repDone} / {d.month.reports} rapor</p></div>
            </div>
          </div>
        </W>
        <W id="trend" className="mb-6">
          <div className={`${card} p-4`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-text-secondary"><span className="material-icons text-[18px] text-blue-500 dark:text-blue-400">show_chart</span> Son 6 Ay Trend</h2>
              <span className="text-xs text-text-muted">Teklif · İş Emri · Rapor</span>
            </div>
            <TrendChart {...d.trend} />
          </div>
        </W>
        {d.myOpen > 0 && (
          <div className="mb-6 space-y-2">
            <Link href="/admin/reports/my" className="group flex w-full items-center gap-3 rounded-lg border border-l-4 border-surface-200 border-l-blue-500 bg-surface-0 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-gray-700/40">
              <span className="material-icons flex-shrink-0 text-lg leading-none text-brand-600 dark:text-brand-400">edit_note</span>
              <p className="text-sm font-medium leading-none text-text-secondary">Doldurmanız gereken <span className="font-bold text-brand-700 dark:text-brand-400">{d.myOpen}</span> rapor bulunmaktadır.</p>
              <span className="material-icons ml-auto text-sm text-gray-400 transition-colors group-hover:text-blue-600 dark:group-hover:text-blue-400">arrow_forward</span>
            </Link>
          </div>
        )}
        <W id="kpi" className="mb-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {([["Firma", "business", d.kpi.companies], ["Personel", "badge", d.kpi.staff], ["Firma Yetkilisi", "person", d.kpi.contacts], ["Departman", "folder", d.kpi.departments], ["Toplam Kullanıcı", "group", d.kpi.users]] as const).map(([l, i, n]) => (
              <div key={l} className={`${card} p-4`}>
                <div className="mb-2 flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wide text-text-muted">{l}</span><span className="material-icons text-lg text-brand-600 dark:text-brand-400">{i}</span></div>
                <p className="text-2xl font-bold text-text-primary">{n}</p>
              </div>
            ))}
          </div>
        </W>
        <div className="dashboard-row mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <W id="devices" className={`${card} p-4`}>
            <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold text-text-secondary">Cihazlar</h2><span className="text-lg font-bold text-text-primary">{devTotal}</span></div>
            <div className="space-y-2"><Row c="bg-green-500" label="Aktif" value={d.devices.active ?? 0} /><Row c="bg-yellow-500" label="Bakımda" value={d.devices.maintenance ?? 0} /><Row c="bg-gray-400" label="Pasif" value={d.devices.passive ?? 0} /></div>
            {devTotal > 0 && <div className="mt-3 flex h-1.5 gap-1 overflow-hidden rounded-full bg-surface-100">
              {([["bg-green-500", d.devices.active], ["bg-yellow-500", d.devices.maintenance], ["bg-gray-400", d.devices.passive]] as const).filter(([, n]) => n).map(([c, n]) => <div key={c} className={c} style={{ width: `${pct(n ?? 0, devTotal)}%` }} />)}
            </div>}
          </W>
          <W id="vehicles" className={`${card} p-4`}>
            <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold text-text-secondary">Araçlar</h2><span className="text-lg font-bold text-text-primary">{vehTotal}</span></div>
            <div className="space-y-2"><Row c="bg-green-500" label="Aktif" value={d.vehicles.active ?? 0} /><Row c="bg-gray-400" label="Pasif" value={d.vehicles.passive ?? 0} /><Row c="bg-red-400" label="Satıldı" value={d.vehicles.sold ?? 0} /></div>
          </W>
          <W id="offers" className={`${card} p-4`}>
            <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold text-text-secondary">Teklifler</h2><span className="text-lg font-bold text-text-primary">{offTotal}</span></div>
            <div className="space-y-2"><Row c="bg-gray-400" label="Taslak" value={d.offers.draft ?? 0} /><Row c="bg-blue-500" label="Gönderildi" value={d.offers.sent ?? 0} /><Row c="bg-green-500" label="Onaylı" value={d.offers.approved ?? 0} /><Row c="bg-red-500" label="Reddedildi" value={d.offers.rejected ?? 0} /><Row c="bg-amber-500" label="Süresi Geçmiş" value={d.offers.expired ?? 0} /></div>
          </W>
        </div>
        <div className="dashboard-row mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <W id="wos" className={`${card} p-4`}>
            <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold text-text-secondary"><span className="material-icons text-[18px] text-brand-600 dark:text-brand-400">engineering</span> İş Emirleri</h2><span className="text-lg font-bold text-text-primary">{woTotal}</span></div>
            <div className="space-y-2"><Row c="bg-gray-400" label="Açık (henüz başlanmamış)" value={d.wo.open} /><Row c="bg-blue-500" label="Devam Eden" value={d.wo.partial} /><Row c="bg-emerald-500" label="Bu Ay Tamamlanan" value={d.wo.doneMonth} /><Row c="bg-red-500" label="Gecikmiş" value={d.wo.late} valueClass={d.wo.late ? "text-red-600 dark:text-red-400" : "text-text-primary"} /></div>
          </W>
          <W id="reports" className={`${card} p-4`}>
            <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold text-text-secondary"><span className="material-icons text-[18px] text-amber-600 dark:text-amber-400">fact_check</span> Raporlar</h2><span className="text-lg font-bold text-text-primary">{repTotal}</span></div>
            <div className="space-y-2"><Row c="bg-gray-400" label="Taslak" value={d.reports.draft} /><Row c="bg-amber-500" label="Onay Bekliyor" value={d.reports.waiting} /><Row c="bg-green-500" label="Onaylı" value={d.reports.done} /><Row c="bg-red-500" label="Reddedilen" value={d.reports.rejected} /></div>
          </W>
          <W id="revenue" className={`${card} p-4`}>
            <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold text-text-secondary"><span className="material-icons text-[18px] text-green-600 dark:text-green-400">payments</span> Gelir Özeti</h2></div>
            <div className="space-y-3">
              <div><p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">Bu Ay (Onaylı)</p><p className="mt-0.5 text-2xl font-bold text-text-primary">{tl(d.revenue.thisMonth)} <span className="text-xs font-medium text-gray-500 dark:text-gray-400">₺</span></p></div>
              <div className="grid grid-cols-2 gap-2 border-t border-gray-100 pt-2 dark:border-gray-700">
                <div><p className="text-[10px] uppercase text-text-muted">Geçen Ay</p><p className="text-sm font-semibold text-text-secondary">{tl(d.revenue.lastMonth)} ₺</p></div>
                <div><p className="text-[10px] uppercase text-text-muted">Bekleyen</p><p className="text-sm font-semibold text-amber-700 dark:text-amber-300">{tl(d.revenue.pending)} ₺</p></div>
              </div>
            </div>
          </W>
        </div>
        <div className="dashboard-row mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <W id="today" className={card}>
            <Head icon="today" title="Bugünün Programı" right={`${d.todayWos.length} iş emri`} />
            {d.todayWos.length === 0 ? <Empty icon="event_available" iconClass="text-gray-300" text="Bugün için planlı iş yok" /> : (
              <div className="divide-y divide-surface-200">{d.todayWos.map((w) => (
                <Link key={w.id} href={`/admin/work-orders/${w.id}`} className="block px-4 py-2.5 transition-colors hover:bg-surface-100">
                  <p className="truncate text-sm font-medium text-text-primary">{w.company}</p><p className="text-[11px] text-text-muted">{w.no} · {w.startAt.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })}</p>
                </Link>))}</div>)}
          </W>
          <W id="approval" className={card}>
            <Head icon="pending_actions" iconClass="text-amber-600 dark:text-amber-400" title="Onay Bekleyenler" right={`${d.pendingApproval.length} rapor`} />
            {d.pendingApproval.length === 0 ? <Empty text="Onay bekleyen rapor yok" /> : (
              <div className="divide-y divide-surface-200">{d.pendingApproval.map((r) => (
                <Link key={r.id} href={`/admin/reports/${r.id}`} className="block px-4 py-2.5 transition-colors hover:bg-surface-100"><p className="truncate text-sm font-medium text-text-primary">{r.company}</p><p className="text-[11px] text-text-muted">{r.no}</p></Link>))}</div>)}
          </W>
          <W id="upcoming" className={card}>
            <Head icon="event" iconClass="text-blue-500 dark:text-blue-400" title="Yaklaşan Kontroller" right="7 gün" />
            {d.upcoming.length === 0 ? <Empty text="Yaklaşan kontrol yok" /> : (
              <div className="divide-y divide-surface-200">{d.upcoming.map((r) => (
                <Link key={r.id} href={`/admin/reports/${r.id}`} className="block px-4 py-2.5 transition-colors hover:bg-surface-100"><p className="truncate text-sm font-medium text-text-primary">{r.company}</p><p className="text-[11px] text-text-muted">{r.no} · {formatDate(r.d!)}</p></Link>))}</div>)}
          </W>
        </div>
        <div className="dashboard-row mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <W id="topCompanies" className={card}>
            <Head icon="emoji_events" iconClass="text-blue-500 dark:text-blue-400" title="En Aktif Firmalar" right="30 gün" ince />
            {d.topCompanies.length === 0 ? <Empty icon="emoji_events" iconClass="text-gray-300" text="Son 30 günde kayıt yok" /> : (
              <div className="divide-y divide-surface-200">{d.topCompanies.map((c, i) => (
                <Link key={c.id} href={`/admin/companies/${c.id}`} className="block px-4 py-2.5 transition-colors hover:bg-surface-100">
                  <div className="flex items-center gap-3">
                    <Rank i={i} />
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-text-primary">{c.name}</p><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-100"><div className="h-full bg-blue-500" style={{ width: `${pct(c.n, maxC)}%` }} /></div></div>
                    <span className="flex-shrink-0 text-sm font-bold text-brand-600 dark:text-brand-400">{c.n}</span>
                  </div>
                </Link>))}</div>)}
          </W>
          <W id="topStaff" className={card}>
            <Head icon="military_tech" title="En Üretken Personeller" right="30 gün · onaylı" ince />
            {d.topStaff.length === 0 ? <Empty icon="military_tech" iconClass="text-gray-300" text="Son 30 günde onaylı rapor yok" /> : (
              <div className="divide-y divide-surface-200">{d.topStaff.map((u, i) => (
                <div key={u.id} className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <Rank i={i} />
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-text-primary">{u.name}</p><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-100"><div className="h-full bg-blue-500" style={{ width: `${pct(u.n, maxS)}%` }} /></div></div>
                    <span className="flex-shrink-0 text-sm font-bold text-text-muted">{u.n}</span>
                  </div>
                </div>))}</div>)}
          </W>
          <W id="activity" className={card}>
            <Head icon="history" iconClass="text-blue-500 dark:text-blue-400" title="Son Aktiviteler" />
            {d.activities.length === 0 ? <Empty icon="history" iconClass="text-gray-300" text="Henüz aktivite yok" /> : (
              <div className="max-h-80 divide-y divide-surface-200 overflow-y-auto">{d.activities.map((a, i) => (
                <Link key={i} href={a.href} className="block px-4 py-2.5 transition-colors hover:bg-surface-100">
                  <div className="flex items-start gap-2.5">
                    <span className={`material-icons mt-0.5 flex-shrink-0 text-[16px] ${a.color}`}>{a.icon}</span>
                    <div className="min-w-0 flex-1"><p className="text-[13px] leading-snug text-text-secondary">{a.text}</p><p className="mt-0.5 text-[10px] text-gray-400">{ago(a.at)}</p></div>
                  </div>
                </Link>))}</div>)}
          </W>
        </div>
        <div className="dashboard-row mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
          <W id="devAlerts" className={card}>
            <Head title="Cihaz Uyarıları" right="15–60 gün kala uyarı" ince />
            <AlertList items={d.deviceAlerts} base="/admin/devices" empty="Tüm cihazlar normal durumda" />
          </W>
          <W id="vehAlerts" className={card}>
            <Head title="Araç Uyarıları" right="15–45 gün kala uyarı" ince />
            <AlertList items={d.vehicleAlerts} base="/admin/vehicles" empty="Tüm araçlar normal durumda" />
          </W>
        </div>
      </div>
    </DashboardShell>
  );
}

function Rank({ i }: { i: number }) {
  const c = ["bg-yellow-100 text-yellow-700 dark:bg-yellow-900/60 dark:text-yellow-200", "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-200", "bg-orange-100 text-orange-700 dark:bg-orange-900/60 dark:text-orange-200"][i] ?? "bg-surface-100 text-text-muted";
  return <span className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${c}`}>{i + 1}</span>;
}
function AlertList({ items, base, empty }: { items: { id: number; name: string; label: string; date: string; days: number }[]; base: string; empty: string }) {
  if (!items.length) return <Empty text={empty} />;
  return (
    <div className="max-h-80 divide-y divide-surface-200 overflow-y-auto">
      {items.map((a, i) => (
        <Link key={i} href={`${base}/${a.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-surface-100">
          <div className="min-w-0"><p className="truncate text-sm font-medium text-text-primary">{a.name}</p><p className="text-[11px] text-text-muted">{a.label} · {formatDate(a.date)}</p></div>
          <span className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${a.days < 0 ? "bg-red-100 text-red-700" : a.days <= 15 ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}>
            {a.days < 0 ? `${-a.days} gün gecikti` : a.days === 0 ? "Bugün" : `${a.days} gün kaldı`}</span>
        </Link>
      ))}
    </div>
  );
}

