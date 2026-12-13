import Link from "next/link";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { formatDate } from "@/lib/utils";
import { Crumbs } from "@/components/ui/page-header";

/**
 * Orijinal /admin/work-orders/{id}/history: sol sütunda "İş Emri Özeti" + "Müşteri Etkileşimi",
 * sağda iş emri ve raporlarının olaylarını birleştiren "İşlem Akışı".
 */
async function loadWo(tenantId: number, id: number) {
  const W = schema.workOrders;
  const [w] = await db.select({ w: W, company: schema.companies.name }).from(W).innerJoin(schema.companies, eq(schema.companies.id, W.companyId))
    .where(and(eq(W.id, id), eq(W.tenantId, tenantId), isNull(W.deletedAt)));
  return w;
}

export async function generateMetadata({ params }: PageProps<"/admin/work-orders/[id]/history">) {
  const user = await requirePerm("work_orders.view", "work_orders.view_own");
  const w = await loadWo(user.tenantId, Number((await params).id));
  return { title: w ? `İşlem Geçmişi | ${w.w.no}` : "İşlem Geçmişi" };
}

// İş emri durumu — işlem geçmişi özetindeki rozet
const ST: Record<string, [string, string, string]> = {
  not_started: ["Başlanmadı", "schedule", "bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200"],
  partial: ["Devam Ediyor", "engineering", "bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200"],
  completed: ["Tamamlandı", "check_circle", "bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200"],
  sent: ["Gönderildi", "mark_email_read", "bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"],
  cancelled: ["İptal Edildi", "block", "bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200"],
};

type Ev = { icon: string; bg: string; fg: string; title: string; note?: string };
const EV: Record<string, Ev> = {
  created: { icon: "add_circle", bg: "bg-slate-100 dark:bg-slate-700", fg: "text-slate-600 dark:text-slate-300", title: "İş emri oluşturuldu" },
  updated: { icon: "edit", bg: "bg-amber-100 dark:bg-amber-900/40", fg: "text-amber-600 dark:text-amber-400", title: "İş emri düzenlendi" },
  cancelled: { icon: "block", bg: "bg-red-100 dark:bg-red-900/40", fg: "text-red-600 dark:text-red-400", title: "İş emri iptal edildi" },
  sent: { icon: "send", bg: "bg-blue-100 dark:bg-blue-900/40", fg: "text-blue-600 dark:text-blue-400", title: "Raporlar e-posta ile gönderildi", note: "Gönderim yapıldı. Alıcının e-postayı açtığı anlamına gelmez." },
  email_opened: { icon: "drafts", bg: "bg-amber-100 dark:bg-amber-900/40", fg: "text-amber-600 dark:text-amber-400", title: "E-posta açıldı (yaklaşık)", note: "YAKLAŞIK: e-posta istemcileri görselleri önceden yükleyebilir." },
  link_clicked: { icon: "ads_click", bg: "bg-emerald-100 dark:bg-emerald-900/40", fg: "text-emerald-600 dark:text-emerald-400", title: "Portal açıldı", note: "KESİN: müşteri e-postadaki bağlantıya tıkladı." },
  viewed: { icon: "visibility", bg: "bg-emerald-100 dark:bg-emerald-900/40", fg: "text-emerald-600 dark:text-emerald-400", title: "Rapor görüntülendi", note: "KESİN: rapor sayfası açıldı." },
  downloaded: { icon: "download", bg: "bg-indigo-100 dark:bg-indigo-900/40", fg: "text-indigo-600 dark:text-indigo-400", title: "Rapor indirildi", note: "KESİN: rapor PDF'i indirildi." },
  pdf_opened: { icon: "download", bg: "bg-gray-100 dark:bg-gray-700", fg: "text-gray-600 dark:text-gray-300", title: "Rapor indirildi (personel)", note: "İç kayıt: raporu kimin indirdiği. Müşteri etkileşimi sayılmaz." },
};
const REPORT_ACTIONS = ["viewed", "downloaded", "pdf_opened"];
const WO_ACTIONS = ["created", "updated", "cancelled", "email_opened", "link_clicked"];

const pad = (n: number) => String(n).padStart(2, "0");
const parts = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
  .formatToParts(d).map((p) => [p.type, p.value]));
const fmt = (d: Date, sec = false) => { const p = parts(d); return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}${sec ? `:${p.second}` : ""}`; };
const short = (d: Date) => { const p = parts(d); return `${p.day}.${p.month} ${pad(+p.hour)}:${p.minute}`; };

type Row = { key: string; action: string; at: Date; customer: boolean; actor: string | null; reportNo?: string; ip: string | null; times: number; recipients?: string[]; reportCount?: number };

export default async function Page({ params }: PageProps<"/admin/work-orders/[id]/history">) {
  const user = await requirePerm("work_orders.view", "work_orders.view_own");
  const id = Number((await params).id);
  const d = await loadWo(user.tenantId, id);
  if (!d) notFound();
  const { w } = d;
  const T = user.tenantId, A = schema.auditLogs, U = schema.users;

  const reps = await db.select({ id: schema.reports.id, no: schema.reports.no }).from(schema.reports).where(and(eq(schema.reports.workOrderId, id), eq(schema.reports.tenantId, T)));
  const repNo = new Map(reps.map((r) => [r.id, r.no]));
  const [contact, creator, woLogs, repLogs, sends] = await Promise.all([
    w.contactUserId ? db.select({ name: U.name }).from(U).where(eq(U.id, w.contactUserId)) : Promise.resolve([]),
    w.createdBy ? db.select({ name: U.name }).from(U).where(eq(U.id, w.createdBy)) : Promise.resolve([]),
    db.select({ l: A, actor: U.name }).from(A).leftJoin(U, eq(U.id, A.actorUserId))
      .where(and(eq(A.tenantId, T), eq(A.entityType, "work_order"), eq(A.entityId, id), inArray(A.action, WO_ACTIONS))),
    reps.length ? db.select({ l: A, actor: U.name }).from(A).leftJoin(U, eq(U.id, A.actorUserId))
      .where(and(eq(A.tenantId, T), eq(A.entityType, "report"), inArray(A.entityId, reps.map((r) => r.id)), inArray(A.action, REPORT_ACTIONS))) : Promise.resolve([]),
    db.select({ s: schema.emailDispatches, actor: U.name }).from(schema.emailDispatches).leftJoin(U, eq(U.id, schema.emailDispatches.sentBy))
      .where(and(eq(schema.emailDispatches.tenantId, T), eq(schema.emailDispatches.entityType, "work_order"), eq(schema.emailDispatches.entityId, id))).orderBy(asc(schema.emailDispatches.sentAt)),
  ]);

  // Tüm olaylar (yeni → eski); art arda aynı olay (aynı rapor, kişi, IP) "N kez" olarak birleşir
  const raw: Omit<Row, "times">[] = [
    ...woLogs.map(({ l, actor }) => ({ key: `w${l.id}`, action: l.action, at: l.createdAt, customer: l.actorType === "customer", actor, ip: l.ip })),
    ...repLogs.map(({ l, actor }) => ({ key: `r${l.id}`, action: l.action === "downloaded" && l.actorType !== "customer" ? "pdf_opened" : l.action, at: l.createdAt, customer: l.actorType === "customer", actor, ip: l.ip, reportNo: repNo.get(l.entityId) })),
    ...sends.map(({ s, actor }) => ({ key: `s${s.id}`, action: "sent", at: s.sentAt, customer: false, actor, ip: null, recipients: s.recipients, reportCount: ((s.meta as { reportIds?: number[] } | null)?.reportIds ?? []).length || reps.length })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  const rows: Row[] = [];
  for (const r of raw) {
    const p = rows[rows.length - 1];
    if (p && r.action !== "sent" && p.action === r.action && p.reportNo === r.reportNo && p.customer === r.customer && p.actor === r.actor && p.ip === r.ip) { p.times++; continue; }
    rows.push({ ...r, times: 1 });
  }
  const count = (a: string) => rows.filter((r) => r.action === a).length;
  const st = ST[w.status] ?? ST.not_started;
  const lastSend = sends[sends.length - 1]?.s.sentAt;
  const stats: [string, string, string, number, boolean?][] = [
    ["send", "text-blue-500 dark:text-blue-400", "Gönderim", sends.length],
    ["drafts", "text-amber-500 dark:text-amber-400", "E-posta açıldı", count("email_opened"), true],
    ["ads_click", "text-emerald-500 dark:text-emerald-400", "Portal açıldı", count("link_clicked")],
    ["visibility", "text-emerald-500 dark:text-emerald-400", "Rapor görüntülendi", count("viewed")],
    ["download", "text-indigo-500 dark:text-indigo-400", "Rapor indirildi", count("downloaded")],
  ];
  const dl = (k: string, v: React.ReactNode, trunc?: boolean) => (
    <div className="flex items-center justify-between gap-3 py-2.5"><dt className="text-text-muted">{k}</dt><dd className={trunc ? "font-semibold text-text-primary text-right truncate max-w-[55%]" : "font-semibold text-text-primary"}>{v}</dd></div>);
  const Dot = () => <span className="text-gray-300 dark:text-gray-500">·</span>;

  return (
    <div className="space-y-6">
      <Crumbs items={[{ label: "İş Emirleri", href: "/admin/work-orders" }, { label: w.no, href: `/admin/work-orders/${id}` }, { label: "İşlem Geçmişi" }]} />
      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-slate-600 to-slate-800 text-white flex items-center justify-center shadow flex-shrink-0"><span className="material-icons text-[26px]" aria-hidden="true">timeline</span></div>
            <div className="min-w-0"><h1 className="text-h3 font-semibold text-text-primary truncate">İşlem Geçmişi</h1><p className="text-sm text-text-muted truncate"> {w.no} · {d.company} </p></div>
          </div>
          <Link href={`/admin/work-orders/${id}`} className="inline-flex items-center gap-1.5 px-4 py-2 border border-surface-200 rounded text-crm font-medium text-text-secondary bg-surface-0 hover:bg-surface-100 transition-colors flex-shrink-0"><span className="material-icons text-base" aria-hidden="true">arrow_back</span> İş Emrine Dön </Link>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-6">
            <h3 className="text-crm font-semibold text-text-primary mb-4 flex items-center gap-2"><span className="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">info</span> İş Emri Özeti </h3>
            <div className="mb-4"><span className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full ${st[2]}`}><span className="material-icons text-[14px]" aria-hidden="true">{st[1]}</span><span>{st[0]}</span></span></div>
            <dl className="divide-y divide-surface-200 text-sm">
              {dl("İş Emri No", w.no)}
              {dl("Firma", d.company, true)}
              {dl("Yetkili", contact[0]?.name ?? "—", true)}
              {dl("Tarih", formatDate(w.openedOn))}
              {dl("Raporlar gönderildi", w.status === "sent" && lastSend ? fmt(lastSend) : "Gönderilmedi")}
              {dl("Oluşturan", creator[0]?.name ?? "—", true)}
            </dl>
          </div>
          <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-6">
            <h3 className="text-crm font-semibold text-text-primary mb-4 flex items-center gap-2"><span className="material-icons text-base text-emerald-600 dark:text-emerald-400" aria-hidden="true">insights</span> Müşteri Etkileşimi </h3>
            <dl className="space-y-2.5 text-sm">{stats.map(([ic, c, l, n, approx]) => (
              <div key={l} className="flex items-center justify-between gap-3">
                <dt className="text-text-muted flex items-center gap-2"><span className={`material-icons text-[16px] ${c}`} aria-hidden="true">{ic}</span>{l}{approx && <> <span className="text-[10px]">(yaklaşık)</span></>}</dt>
                <dd className="font-semibold text-text-primary">{n}</dd>
              </div>))}</dl>
          </div>
        </div>
        <div className="lg:col-span-2">
          <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-6">
            <h3 className="text-crm font-semibold text-text-primary mb-6 flex items-center gap-2"><span className="material-icons text-base text-slate-600 dark:text-slate-400" aria-hidden="true">history</span> İşlem Akışı <span className="ml-auto text-xs font-normal text-text-muted">{rows.length} kayıt</span></h3>
            {rows.length === 0 ? <p className="py-8 text-center text-sm text-text-muted">Henüz kayıt yok.</p> : (
              <ol className="relative border-s-2 border-surface-200 ms-4">
                {rows.map((r, idx) => {
                  const ev = EV[r.action] ?? { icon: "radio_button_checked", bg: "bg-slate-100", fg: "text-slate-600", title: r.action };
                  // gönderimden sonra müşterinin ilk indirme/görüntüleme kaydı
                  const later = r.action === "sent" ? (["viewed", "downloaded"] as const).map((a) => rows.slice(0, idx).reverse().find((x) => x.action === a && x.customer)).filter((x) => !!x) : [];
                  return (
                    <li key={r.key} className="mb-7 last:mb-0 ms-8">
                      <span className={`absolute -start-[19px] flex items-center justify-center w-9 h-9 rounded-full ring-4 ring-surface-0 ${ev.bg}`}><span className={`material-icons text-[18px] ${ev.fg}`} aria-hidden="true">{ev.icon}</span></span>
                      <div className="bg-surface-50 rounded px-4 py-3 border border-surface-200">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <h3 className="text-crm font-semibold text-text-primary flex items-center gap-2"> {ev.title} {r.times > 1 && <span className="text-[11px] font-normal px-1.5 py-0.5 rounded-full bg-surface-200 text-text-secondary"> {r.times} kez </span>}</h3>
                          <time className="text-xs text-text-muted flex items-center gap-1 flex-shrink-0" title={fmt(r.at, true)}><span className="material-icons text-[13px]" aria-hidden="true">schedule</span> {fmt(r.at)} </time>
                        </div>
                        <p className="text-xs text-text-muted mt-1 flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1"><span className="material-icons text-[13px]" aria-hidden="true">{r.customer ? "business" : "person"}</span><span className="font-medium text-text-secondary"> {r.customer ? "Müşteri" : r.actor ?? "Sistem"} </span></span>
                          {r.reportNo && <><Dot /><span className="font-medium">{r.reportNo}</span></>}
                          {r.ip && <><Dot /><span className="font-mono text-[11px]">{r.ip}</span></>}
                        </p>
                        {r.recipients && <p className="text-xs text-text-secondary mt-1.5"><span className="text-text-muted">Alıcı:</span> {r.recipients.join(", ")} <span className="text-text-muted"> · {r.reportCount} rapor</span></p>}
                        {later.length > 0 && (
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs bg-surface-0 border border-surface-200 rounded px-2.5 py-1.5">
                            <span className="text-text-muted">Sonrasında:</span>
                            {later.map((x) => (
                              <span key={x.key} className={`inline-flex items-center gap-1 ${EV[x.action].fg}`}><span className="material-icons text-[13px]" aria-hidden="true">{EV[x.action].icon}</span><span className="font-medium">{x.action === "viewed" ? "Görüntülendi" : "İndirildi"}</span><span className="text-text-muted">{short(x.at)}</span></span>))}
                          </div>)}
                        {ev.note && <p className="text-[11px] text-text-muted/80 mt-1.5 italic">{ev.note}</p>}
                      </div>
                    </li>);
                })}
              </ol>)}
            <div className="mt-5 pt-4 border-t border-surface-200">
              <p className="text-[11px] text-text-muted leading-relaxed"><span className="material-icons text-[13px] align-middle" aria-hidden="true">info</span> <strong>Rapor görüntülendi/indirildi</strong> ve <strong>portal tıklandı</strong> kayıtları kesindir — sunucuya gelen gerçek isteklerdir. <strong>E-posta açıldı</strong> ise yaklaşıktır. Karar verirken görüntüleme/indirme kaydına güvenin. </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
