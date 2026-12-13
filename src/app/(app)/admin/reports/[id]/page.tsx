import Link from "next/link";
import { KirintiAdi } from "@/components/shell/kirinti";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { loadReport } from "@/lib/reports";
import { appUrl } from "@/lib/mail";
import { formatDate } from "@/lib/utils";
import { INSPECTION_TYPES } from "@/lib/report-template/presets";
import { DetailActions } from "./detail-actions";
import { GonderimKutusu, KopyalaDugme, RaporBetik } from "@/components/rapor-detay/istemci";

export const metadata = { title: "Rapor Detayı" };

/* Orijinal Report rozetleri (result_badge / status_badge / approval_badge) */
type Rozet = [string, string, string];
const SONUC: Record<string, Rozet> = {
  suitable: ["Uygun", "bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200", "check_circle"],
  conditional: ["Şartlı Uygun", "bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200", "warning"],
  unsuitable: ["Uygun Değil", "bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200", "cancel"],
};
const DURUM: Record<string, Rozet> = {
  pending: ["Başlangıç", "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300", "radio_button_unchecked"],
  filling: ["Dolduruluyor", "bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200", "edit_note"],
  inspector_pending: ["Muayeneci Onayında", "bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200", "hourglass_top"],
  approver_pending: ["Onay Bekliyor", "bg-indigo-100 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200", "pending_actions"],
  completed: ["Tamamlandı", "bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200", "task_alt"],
  rejected: ["Reddedildi", "bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200", "block"],
};
const TASLAK: Rozet = ["Taslak", "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300", "edit"];
const ONAYLI: Rozet = ["Onaylandı", "bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200", "verified"];
const EIMZA: Rozet = ["E-imzalı", "bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200", "verified_user"];
const Rz = ({ v }: { v: Rozet }) => <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full ${v[1]}`}><span className="material-icons text-[14px]">{v[2]}</span><span>{v[0]}</span></span>;

const dugme = "inline-flex items-center justify-center flex-1 lg:flex-none px-4 py-2 border border-surface-200 rounded shadow-sm text-crm font-medium text-text-secondary bg-surface-0 hover:bg-surface-100 transition-colors";
const kart = "bg-surface-0 border border-surface-200 shadow-sm rounded";
const ist = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
const gunSaat = (d: Date) => ist.format(d).replace(",", "");

export default async function Page({ params }: PageProps<"/admin/reports/[id]">) {
  const user = await requirePerm("reports.view", "reports.view_own", "reports.view_pending");
  const id = Number((await params).id);
  const d = await loadReport({ id, tenantId: user.tenantId });
  if (!d) notFound();
  const { r } = d;
  const mine = r.assignedUserId === user.id || r.approverUserId === user.id || r.assignedUserId == null;
  if (!user.can("reports.view") && !mine) notFound();
  const base = appUrl((await headers()).get("host"));
  const [child] = await db.select({ id: schema.reports.id, no: schema.reports.no }).from(schema.reports).where(eq(schema.reports.parentReportId, id));
  const canApprove = r.status === "approver_pending" && (r.approverUserId === user.id || user.can("reports.approve"));
  const tamam = r.status === "completed";
  const pdfVar = tamam || r.status === "approver_pending" || r.status === "inspector_pending";
  const pdfHref = r.isExternalPdf && r.externalPdfFileId ? `/files/${r.externalPdfFileId}?inline=1` : `/admin/reports/${id}/pdf/view`;
  const geri = user.can("reports.view") ? "/admin/reports" : "/admin/reports/my";
  const genel = `${base}/r/${r.publicToken}`;
  const taslaktan = (r.status === "filling" || r.status === "rejected") && !!d.template && !r.isExternalPdf && (r.assignedUserId === user.id || user.can("reports.view"));
  const bilgi: [string, string, React.ReactNode, string?][] = [
    ["tag", "Rapor No", r.no],
    ["inventory_2", "Ürün/Hizmet", d.product, "trunc"],
    ["assignment", "İş Emri", <a key="w" href={`/admin/work-orders/${r.workOrderId}`} className="text-brand-600 hover:underline dark:text-brand-400">{d.wo.no}</a>, "link"],
    ["business", "Firma", <a key="c" href={`/admin/companies/${d.company.id}`} className="text-brand-600 hover:underline dark:text-brand-400">{d.company.name}</a>, "linktrunc"],
    ["event", "Muayene Tarihi", r.inspectionAt ? formatDate(r.inspectionAt) : r.reportDate ? formatDate(r.reportDate) : "-"],
    ["event_repeat", "Sonraki Muayene", r.nextInspectionDate ? formatDate(r.nextInspectionDate) : "-", "sonraki"],
    ["person", "Atanan Kullanıcı", d.assignee?.name ?? "-"],
    ...(d.contractNo ? [["description", "Sözleşme No", d.contractNo] as [string, string, React.ReactNode]] : []),
    ...(d.labelCode ? [["qr_code_2", "Karekod Etiketi", d.labelCode] as [string, string, React.ReactNode]] : []),
    ["schedule", "Oluşturulma", gunSaat(r.createdAt)],
  ];
  const dd = (tur: string | undefined, v: React.ReactNode, k: string) => {
    if (tur === "trunc") return <dd className="font-semibold text-text-primary text-right truncate max-w-[55%]" title={String(v)}>{v}</dd>;
    if (tur === "link") return <dd className="font-semibold text-right">{v}</dd>;
    if (tur === "linktrunc") return <dd className="font-semibold text-right truncate max-w-[55%]">{v}</dd>;
    if (tur === "sonraki") return <dd className="font-semibold text-right text-gray-900 dark:text-white"> {v} </dd>;
    return <dd key={k} className="font-semibold text-text-primary text-right">{v}</dd>;
  };

  return (
    <div className="space-y-6">
      <KirintiAdi ad={r.no} />
      <RaporBetik id={id} onayli={tamam} imzali={r.esigned} />
      <div>
        <div className={`${kart} p-6`}>
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4 flex-wrap min-w-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-lg flex-shrink-0"> <i className="material-icons text-[30px] sm:text-[32px]" aria-hidden="true">description</i> </div>
              <div className="min-w-0">
                <h1 className="text-h3 sm:text-h2 font-semibold text-text-primary truncate">{r.no}</h1>
                <p className="mt-0.5 text-sm text-text-muted truncate">{d.product}</p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  {" "}<Rz v={tamam && SONUC[r.result] ? SONUC[r.result] : DURUM[r.status]} />{" "}
                  <Rz v={r.approvedAt ? (r.esigned ? EIMZA : ONAYLI) : TASLAK} />{" "}
                  {r.cancelledAt && <Rz v={["Revize edildi (geçersiz)", "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300", "history"]} />}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 lg:flex-shrink-0">
              {" "}
              {tamam && <><a href={pdfHref} className={dugme}> <i className="material-icons text-base mr-1.5" aria-hidden="true">open_in_new</i> Görüntüle </a>{" "}</>}
              {tamam && user.can("reports.download") && <><a href={`/admin/reports/${id}/download-pdf`} className="inline-flex items-center justify-center flex-1 lg:flex-none px-4 py-2 rounded-lg shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 transition-colors"> <i className="material-icons text-base mr-1.5" aria-hidden="true">download</i> PDF İndir </a>{" "}</>}
              {pdfVar && user.can("reports.regenerate_pdf") && <><button type="button" data-onclick="regenerateReportPdf" id="regen-btn" className={dugme} title="Excel hesaplamalarını tazeleyip PDF'i yeniden üretir"> <i className="material-icons text-base mr-1.5" aria-hidden="true">autorenew</i> PDF Yenile </button>{" "}</>}
              {taslaktan && <><button type="button" data-onclick="taslaktanCek" id="sync-btn" className={dugme} title="Rapor taslağında yapılan değişiklikleri rapora uygular ve PDF oluşturur"> <i className="material-icons text-base mr-1.5" aria-hidden="true">sync_alt</i> Taslaktan çek ve PDF oluştur </button>{" "}</>}
              <DetailActions id={id} no={r.no} product={d.product} defaultTemplateId={d.defaultTemplateId} canApprove={canApprove} canEsign={user.can("reports.esign")}
                canPdf={user.can("reports.upload_external_pdf")} canStart={false} />
              <Link href={geri} className={dugme}> <i className="material-icons text-base mr-1.5" aria-hidden="true">arrow_back</i> Geri Dön </Link>{" "}
            </div>
          </div>
        </div>
      </div>
      {r.status === "rejected" && r.rejectReason && <div className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><b>Ret gerekçesi:</b> {r.rejectReason}</div>}
      {child && <div className="rounded border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Bu raporun revizyonu var: <Link href={`/admin/reports/${child.id}`} className="font-semibold underline">{child.no}</Link></div>}

      <div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 min-w-0 space-y-6">
            <div className={`${kart} p-6`}>
              <h3 className="text-crm font-semibold text-text-primary mb-4 flex items-center"> <i className="material-icons text-base mr-2 text-blue-600 dark:text-blue-400" aria-hidden="true">info</i> Rapor Bilgileri </h3>
              <dl className="divide-y divide-surface-200 text-sm">
                {bilgi.map(([ic, k, v, tur]) => (
                  <div key={k} className="flex items-center justify-between gap-3 py-2.5"> <dt className="text-text-muted flex items-center gap-2"><i className="material-icons text-[16px] text-gray-300 dark:text-gray-400" aria-hidden="true">{ic}</i>{k}</dt> {dd(tur, v, k)} </div>
                ))}
              </dl>
            </div>
            {(d.template || r.isExternalPdf) && (
              <div className={`${kart} p-6`}>
                <h3 className="text-crm font-semibold text-text-primary mb-4 flex items-center"> <i className="material-icons text-base mr-2 text-purple-600 dark:text-purple-400" aria-hidden="true">article</i> Rapor Taslağı </h3>
                <div className="flex items-center gap-3 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                  <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center"> <i className="material-icons text-purple-600 dark:text-purple-400" aria-hidden="true">description</i> </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">{r.isExternalPdf ? "Dış kaynak PDF" : d.template?.name}</div>
                    <div className="text-xs text-text-muted">{INSPECTION_TYPES[(d.template?.inspectionType ?? "periodic") as keyof typeof INSPECTION_TYPES]}</div>
                  </div>
                </div>
              </div>
            )}
            <div className={`${kart} p-5`}>
              <h3 className="text-crm font-semibold text-text-primary mb-3 flex items-center gap-2"> <i className="material-icons text-base text-indigo-600 dark:text-indigo-400" aria-hidden="true">qr_code_2</i> Genel Görüntüleme </h3>
              <div className="flex items-center gap-3 p-3 bg-brand-50 dark:bg-brand-900/30 rounded-xl border border-brand-500/20">
                <div className="flex-1 min-w-0"> <p className="text-xs text-text-muted mb-1">Misafir erişimli bağlantı</p> <p className="text-xs font-mono text-brand-700 truncate dark:text-brand-300">{genel}</p> </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {" "}<KopyalaDugme url={genel} />{" "}
                  <a href={genel} target="_blank" rel="noopener" aria-label="Genel bağlantıyı yeni sekmede aç" title="Aç"
                    className="p-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"> <i className="material-icons text-sm" aria-hidden="true">open_in_new</i> </a>{" "}
                </div>
              </div>
            </div>
            <GonderimKutusu id={id} no={r.no} sonGonderim={r.sentAt ? gunSaat(r.sentAt) : null} tamam={tamam}
              gonderilebilir={tamam && (user.can("work_orders.send_reports") || user.can("reports.download"))} />
            <a href={`/admin/reports/${id}/history`} className="group flex items-center gap-3 bg-surface-0 border border-surface-200 shadow-sm rounded p-4 hover:shadow-md hover:border-brand-400 transition-all">
              <div className="w-10 h-10 rounded-lg bg-surface-100 group-hover:bg-brand-50 flex items-center justify-center transition-colors flex-shrink-0"> <i className="material-icons text-text-muted group-hover:text-brand-600 transition-colors" aria-hidden="true">timeline</i> </div>
              <div className="flex-1 min-w-0"> <div className="text-crm font-semibold text-text-primary">İşlem Geçmişi</div> <div className="text-xs text-text-muted">Kim, ne zaman, ne yaptı — tüm süreç kaydı</div> </div>
              <i className="material-icons text-text-muted group-hover:text-brand-500 transition-colors" aria-hidden="true">chevron_right</i>
            </a>
          </div>
          <div className="lg:col-span-2 min-w-0 space-y-6">
            {pdfVar ? (
              <div className={`${kart} overflow-hidden`}>
                <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 flex items-center justify-between"> <h3 className="text-lg font-semibold text-white flex items-center"> <i className="material-icons mr-2" aria-hidden="true">picture_as_pdf</i> Rapor PDF </h3> </div>
                <div className="p-4">
                  <div className="md:hidden bg-surface-50 rounded-lg p-6 text-center"> <i className="material-icons text-[40px] text-text-muted" aria-hidden="true">picture_as_pdf</i> <p className="mt-2 text-sm text-text-secondary">Raporu açmak için dokunun.</p> <a href={pdfHref} target="_blank" rel="noopener" className="mt-3 inline-flex items-center justify-center px-4 py-2 rounded-md text-sm font-medium bg-brand-600 text-white">PDF&apos;i Aç / İndir</a> </div>
                  <div className="hidden md:block dz-adm-h-rapor-pdf"> <iframe src={pdfHref} title="Rapor PDF" className="w-full h-full rounded-lg border border-surface-200" /> </div>
                </div>
              </div>
            ) : (
              <div className={`${kart} p-12 text-center`}>
                <i className={`material-icons text-5xl ${r.status === "pending" ? "text-gray-400" : "text-amber-400"}`} aria-hidden="true">edit_note</i>
                <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">{r.status === "pending" ? "Rapora Henüz Başlanmadı" : "Rapor Taslak Hâlinde"}</h3>
                <p className="mt-2 text-sm text-text-muted">{r.status === "pending" ? "Bu rapor için içerik girişi yapılmamış. Rapor doldurulup tamamlandığında PDF burada görüntülenecek." : <>Rapor doldurulmuş ancak henüz tamamlanmamış. PDF, rapor <strong>Tamamla</strong> ile kapatıldığında oluşturulur.</>}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
