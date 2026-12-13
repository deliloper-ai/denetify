import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { cihazGetir } from "@/lib/devices";
import { Crumbs } from "@/components/ui/page-header";
import { localDate } from "@/lib/utils";

export const metadata = { title: "Cihaz Detayı" };

/* Orijinal /admin/devices/{id} (renderDevice) birebir karşılığı */
const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", inactive: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200", maintenance: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200" };
const statusLabels: Record<string, string> = { active: "Aktif", inactive: "Pasif", maintenance: "Bakımda" };
const usageTypeColors: Record<string, string> = { field: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200", intermediate_verification: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" };
const usageTypeLabels: Record<string, string> = { field: "Saha", intermediate_verification: "Ara Doğrulama" };
/* Tailwind sınıfları orijinaldeki gibi renk adından üretilir; tam sınıf adları burada geçer ki derlensin */
const META = {
  maintenance: { label: "Bakım", icon: "build", kutu: "border-blue-300 bg-blue-50 dark:bg-blue-900/20", ikon: "text-blue-600", btn: "bg-blue-600 hover:bg-blue-700" },
  verification: { label: "Ara Doğrulama", icon: "verified", kutu: "border-green-300 bg-green-50 dark:bg-green-900/20", ikon: "text-green-600", btn: "bg-green-600 hover:bg-green-700" },
  calibration: { label: "Kalibrasyon", icon: "precision_manufacturing", kutu: "border-purple-300 bg-purple-50 dark:bg-purple-900/20", ikon: "text-purple-600", btn: "bg-purple-600 hover:bg-purple-700" },
} as const;
const UNIT_LABEL: Record<string, string> = { days: "gün", weeks: "hafta", months: "ay", years: "yıl" };
const formatDate = (s: string | null) => { const m = String(s ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}.${m[2]}.${m[1]}` : "-"; };

export default async function Page({ params }: PageProps<"/admin/devices/[id]">) {
  const user = await requirePerm("devices.view");
  const device = await cihazGetir(user, Number((await params).id));
  if (!device) notFound();
  const today = Date.parse(localDate());
  const etiket = "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px]";
  const rozet = (s: string) => `px-2 py-1 text-xs font-semibold rounded-full ${s}`;
  return (
    <>
      <Crumbs items={[{ label: "Cihazlar", href: "/admin/devices" }, { label: device.name }]} />
      <div className="space-y-6">
        <div id="loading" className="hidden" />
        <div id="content-container" className="space-y-6">
          <div>
            <div className="bg-surface-0 shadow rounded-lg p-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1 min-w-0">
                  <h1 id="deviceName" className="text-2xl font-bold text-text-primary flex items-center gap-2 min-w-0"> <i className="material-icons text-[36px] leading-none shrink-0" aria-hidden="true">cable</i> <span className="truncate">{device.name}</span> </h1>
                  <div id="deviceBadges" className="flex items-center gap-2 mt-2">
                    <span className={rozet(statusColors[device.status])}> {statusLabels[device.status]} </span>
                    <span className={rozet(usageTypeColors[device.usage_type])}> {usageTypeLabels[device.usage_type]} </span>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0">
                  <Link href="/admin/devices" className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-surface-200 text-text-secondary hover:bg-surface-100 transition-colors"> <span className="material-icons text-base" aria-hidden="true">arrow_back</span> Geri Dön </Link>
                  {user.can("devices.update") && <Link href={`/admin/devices/${device.id}/edit`} className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-surface-200 text-text-secondary hover:bg-surface-100 transition-colors"> <span className="material-icons text-base" aria-hidden="true">edit</span> Düzenle </Link>}
                  <Link href={`/admin/devices/${device.id}/maintenance`} className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium transition-colors"> <span className="material-icons text-base" aria-hidden="true">timeline</span> İşlem Geçmişi </Link>
                </div>
              </div>
            </div>
          </div>
          <div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-surface-0 rounded-lg shadow-sm p-6">
                  <h2 className="text-lg font-semibold text-text-primary mb-4">Temel Bilgiler</h2>
                  <div id="deviceInfo" className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      {([["Cihaz Adı", device.name], ["Üretici / Marka", device.manufacturer || "-"], ["Tip / Model", device.model || "-"], ["Seri No", device.serial_number || "-"]] as const).map(([k, v]) => (
                        <div key={k}> <p className="text-sm text-text-muted">{k}</p> <p className="font-medium text-text-primary">{v}</p> </div>
                      ))}
                      <div> <p className="text-sm text-text-muted">Kullanım Tipi</p> <p className="font-medium text-text-primary"> <span className="inline-flex items-center gap-1.5"> <span className="material-icons text-[18px] text-text-muted" aria-hidden="true">{device.usage_type === "field" ? "construction" : "biotech"}</span> {usageTypeLabels[device.usage_type] || device.usage_type || "-"} </span> </p> </div>
                    </div>
                    {device.notes && <div className="mt-4 pt-4 border-t border-surface-200"> <p className="text-sm text-text-muted mb-1">Notlar</p> <p className="text-text-primary">{device.notes}</p> </div>}
                  </div>
                </div>
                <div className="bg-surface-0 rounded-lg shadow-sm p-6">
                  <h2 className="text-lg font-semibold text-text-primary mb-4">Periyot Durumları</h2>
                  <div id="periodStatus" className="space-y-4">
                    {device.schedules.filter((s) => s.is_active).map((s) => {
                      const meta = META[s.type];
                      let badge: React.ReactNode = null, kutu: string = meta.kutu;
                      if (s.next_date) {
                        const diff = Math.ceil((Date.parse(s.next_date) - today) / 864e5);
                        if (diff < 0) { badge = <span className={`${etiket} font-semibold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200`}><span className="material-icons text-[14px]" aria-hidden="true">error</span>{Math.abs(diff)} gün gecikmiş</span>; kutu = "border-red-300 bg-danger-50 dark:border-red-700"; }
                        else if (diff === 0) { badge = <span className={`${etiket} font-semibold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200`}><span className="material-icons text-[14px]" aria-hidden="true">today</span>Bugün vadesi</span>; kutu = "border-red-300 bg-danger-50 dark:border-red-700"; }
                        else if (diff <= 7) { badge = <span className={`${etiket} font-semibold bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200`}><span className="material-icons text-[14px]" aria-hidden="true">warning</span>{diff} gün kaldı</span>; kutu = "border-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 dark:border-yellow-700"; }
                        else if (diff <= 30) badge = <span className={`${etiket} bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200`}><span className="material-icons text-[14px]" aria-hidden="true">schedule</span>{diff} gün</span>;
                        else badge = <span className={`${etiket} bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200`}><span className="material-icons text-[14px]" aria-hidden="true">check_circle</span>{diff} gün</span>;
                      }
                      return (
                        <div key={s.type} className={`p-4 border ${kutu} rounded-lg`}>
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="font-semibold text-text-primary flex items-center gap-1.5"> <span className={`material-icons ${meta.ikon} text-[20px]`} aria-hidden="true">{meta.icon}</span> {meta.label} </h3>
                            {badge}
                          </div>
                          <div className="grid grid-cols-3 gap-3 text-sm">
                            <div> <div className="text-xs text-text-muted">Periyot</div> <div className="font-medium text-text-primary">{(s.period_value || "?") + " " + (UNIT_LABEL[s.period_unit ?? ""] || s.period_unit)}</div> </div>
                            <div> <div className="text-xs text-text-muted">Son işlem</div> <div className="font-medium text-text-primary">{s.last_date ? formatDate(s.last_date) : "—"}</div> </div>
                            <div> <div className="text-xs text-text-muted">Sonraki</div> <div className="font-medium text-text-primary">{s.next_date ? formatDate(s.next_date) : "—"}</div> </div>
                          </div>
                          <div className="mt-3 pt-3 border-t border-surface-200 flex flex-wrap gap-2">
                            <Link href={`/admin/devices/${device.id}/maintenance/create?schedule_id=${s.id}`} className={`dz-dokunma inline-flex items-center gap-1 text-xs px-3 py-1.5 ${meta.btn} text-white rounded-md`}> <span className="material-icons text-[14px]" aria-hidden="true">add_circle</span> Yeni {meta.label} Kaydı </Link>
                            <Link href={`/admin/devices/${device.id}/maintenance?type=${s.type}`} className="dz-dokunma inline-flex items-center gap-1 text-xs px-3 py-1.5 border border-surface-200 text-gray-700 dark:text-gray-200 hover:bg-surface-100 rounded-md"> <span className="material-icons text-[14px]" aria-hidden="true">history</span> Geçmiş </Link>
                          </div>
                        </div>
                      );
                    })}
                    {!device.schedules.some((s) => s.is_active) && (
                      <div className="p-6 border-2 border-dashed border-surface-200 rounded-lg text-center">
                        <span className="material-icons text-gray-500 dark:text-gray-400 text-[40px]" aria-hidden="true">event_busy</span>
                        <h3 className="text-base font-semibold text-text-secondary mt-2">Henüz periyot tanımlanmamış</h3>
                        <p className="text-sm text-text-muted mt-1 max-w-sm mx-auto"> Bu cihaz için <strong>bakım</strong>, <strong>ara doğrulama</strong> veya <strong>kalibrasyon</strong> periyodu eklediğinizde sistem vade tarihlerini hesaplar ve sizi otomatik uyarır. </p>
                        <Link href={`/admin/devices/${device.id}/edit`} className="dz-dokunma inline-flex items-center gap-1.5 mt-4 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm font-medium"> <span className="material-icons text-[18px]" aria-hidden="true">add_circle</span> Periyot Ekle </Link>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="space-y-6">
                <div className="bg-surface-0 rounded-lg shadow-sm p-6">
                  <h2 className="text-lg font-semibold text-text-primary mb-4">Fotoğraf</h2>
                  <div id="devicePhoto" className="flex justify-center">
                    {device.photo_url ? (
                      <div className="relative group">
                        <img loading="lazy" src={device.photo_url} alt={device.name} className="w-full rounded-lg shadow-lg" />
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-10 transition-all rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100">
                          <a href={device.photo_url} target="_blank" className="px-4 py-2 bg-white text-gray-900 rounded-lg shadow-lg hover:bg-gray-100 transition-colors dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"> <svg className="w-5 h-5 inline-block mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" /> </svg> Büyüt </a>
                        </div>
                      </div>
                    ) : (
                      <div className="w-full h-48 bg-gray-200 dark:bg-gray-700 rounded-lg flex items-center justify-center"> <svg className="w-16 h-16 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" /> </svg> </div>
                    )}
                  </div>
                </div>
                <div className="bg-surface-0 rounded-lg shadow-sm p-6">
                  <h2 className="text-lg font-semibold text-text-primary mb-4">Durum</h2>
                  <div id="deviceStatus"> <span className={`inline-flex px-3 py-1 text-sm font-medium rounded-full ${statusColors[device.status]}`}> {statusLabels[device.status]} </span> </div>
                </div>
                <div className="bg-surface-0 rounded-lg shadow-sm p-6">
                  <h2 className="text-lg font-semibold text-text-primary mb-4">Zimmet</h2>
                  <div id="assignmentInfo">
                    {device.assignment_type === "none" && <p className="flex items-center gap-1.5 text-text-secondary"><span className="material-icons text-[18px] text-text-muted" aria-hidden="true">public</span>Herkese Açık</p>}
                    {device.assignment_type === "department" && <> <p className="text-sm text-text-muted">Birim(ler)</p> <p className="font-medium text-blue-600 dark:text-blue-400">{device.assigned_departments.map((x) => x.name).join(", ") || "-"}</p> </>}
                    {device.assignment_type === "user" && <> <p className="text-sm text-text-muted">Personel(ler)</p> <p className="font-medium text-green-600 dark:text-green-400">{device.assigned_users.map((x) => x.name).join(", ") || "-"}</p> </>}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
