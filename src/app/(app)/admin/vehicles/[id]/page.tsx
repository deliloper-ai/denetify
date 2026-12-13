import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { aracGetir } from "@/lib/vehicles";
import { Crumbs } from "@/components/ui/page-header";
import { localDate } from "@/lib/utils";

export const metadata = { title: "Araç Detayı" };

/* Orijinalde araç kaydı olmadan detay sayfası görülemiyor; Cihaz Detayı sayfasının tasarım diliyle kuruldu. */
const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", inactive: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200", sold: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" };
const statusLabels: Record<string, string> = { active: "Aktif", inactive: "Pasif", sold: "Satıldı" };
const tipRenk: Record<string, string> = { commercial: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200", private: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" };
const tr = (s: string | null) => (s ? s.split("-").reverse().join(".") : "—");

export default async function Page({ params }: PageProps<"/admin/vehicles/[id]">) {
  const user = await requirePerm("vehicles.view");
  const v = await aracGetir(user, Number((await params).id));
  if (!v) notFound();
  const today = Date.parse(localDate());
  const etiket = "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px]";
  const vadeler = [["Muayene", "fact_check", v.next_inspection_date], ["Emisyon", "air", v.next_emission_date], ["Trafik Sigortası", "shield", v.insurance_end_date], ["Kasko", "verified_user", v.kasko_end_date]] as const;
  const btn = "inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-surface-200 text-text-secondary hover:bg-surface-100 transition-colors";
  return (
    <>
      <Crumbs items={[{ label: "Araçlar", href: "/admin/vehicles" }, { label: v.plate_number }]} />
      <div className="space-y-6">
        <div className="bg-surface-0 shadow rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2 min-w-0"> <i className="material-icons text-[36px] leading-none shrink-0" aria-hidden="true">directions_car</i> <span className="truncate">{v.plate_number}</span> </h1>
              <div className="flex items-center gap-2 mt-2">
                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${statusColors[v.status]}`}> {statusLabels[v.status]} </span>
                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${tipRenk[v.vehicle_type]}`}> {v.vehicle_type === "commercial" ? "Ticari" : "Hususi"} </span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0">
              <Link href="/admin/vehicles" className={btn}> <span className="material-icons text-base" aria-hidden="true">arrow_back</span> Geri Dön </Link>
              {user.can("vehicles.update") && <Link href={`/admin/vehicles/${v.id}/edit`} className={btn}> <span className="material-icons text-base" aria-hidden="true">edit</span> Düzenle </Link>}
              <Link href={`/admin/vehicles/${v.id}/logs`} className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium transition-colors"> <span className="material-icons text-base" aria-hidden="true">receipt_long</span> Kayıtlar </Link>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-surface-0 rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-text-primary mb-4">Temel Bilgiler</h2>
              <div className="grid grid-cols-2 gap-4">
                {([["Plaka", v.plate_number], ["Araç Tipi", v.vehicle_type === "commercial" ? "Ticari" : "Hususi"], ["Marka", v.brand || "-"], ["Model", v.model || "-"], ["Model Yılı", v.model_year ? String(v.model_year) : "-"]] as const).map(([k, x]) => (
                  <div key={k}> <p className="text-sm text-text-muted">{k}</p> <p className="font-medium text-text-primary">{x}</p> </div>
                ))}
              </div>
              {v.notes && <div className="mt-4 pt-4 border-t border-surface-200"> <p className="text-sm text-text-muted mb-1">Notlar</p> <p className="text-text-primary">{v.notes}</p> </div>}
            </div>
            <div className="bg-surface-0 rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-text-primary mb-4">Vade Durumları</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {vadeler.map(([l, ic, d]) => {
                  let badge: React.ReactNode = <span className={`${etiket} bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200`}>Kayıt yok</span>, kutu = "border-surface-200";
                  if (d) {
                    const diff = Math.ceil((Date.parse(d) - today) / 864e5);
                    if (diff < 0) { badge = <span className={`${etiket} font-semibold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200`}><span className="material-icons text-[14px]" aria-hidden="true">error</span>{Math.abs(diff)} gün geçti</span>; kutu = "border-red-300 bg-danger-50 dark:border-red-700"; }
                    else if (diff === 0) { badge = <span className={`${etiket} font-semibold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200`}><span className="material-icons text-[14px]" aria-hidden="true">today</span>Bugün</span>; kutu = "border-red-300 bg-danger-50 dark:border-red-700"; }
                    else if (diff <= 30) { badge = <span className={`${etiket} font-semibold bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200`}><span className="material-icons text-[14px]" aria-hidden="true">warning</span>{diff} gün kaldı</span>; kutu = "border-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 dark:border-yellow-700"; }
                    else badge = <span className={`${etiket} bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200`}><span className="material-icons text-[14px]" aria-hidden="true">check_circle</span>{diff} gün</span>;
                  }
                  return (
                    <div key={l} className={`p-4 border ${kutu} rounded-lg`}>
                      <div className="flex items-center justify-between mb-2"> <h3 className="font-semibold text-text-primary flex items-center gap-1.5"> <span className="material-icons text-[20px] text-text-muted" aria-hidden="true">{ic}</span> {l} </h3> {badge} </div>
                      <div className="text-sm"> <span className="text-xs text-text-muted">Bitiş: </span> <span className="font-medium text-text-primary">{tr(d)}</span> </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <div className="bg-surface-0 rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-text-primary mb-4">Durum</h2>
              <span className={`inline-flex px-3 py-1 text-sm font-medium rounded-full ${statusColors[v.status]}`}> {statusLabels[v.status]} </span>
            </div>
            <div className="bg-surface-0 rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-text-primary mb-4">Ruhsat Belgesi</h2>
              {v.ruhsat_url ? <a href={v.ruhsat_url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-brand-700 bg-brand-50 dark:bg-brand-900/30 rounded-lg hover:bg-brand-100 transition-colors dark:text-brand-300"> <span className="material-icons text-[15px]" aria-hidden="true">attachment</span> Ruhsatı Görüntüle </a> : <p className="text-sm text-text-muted">Yüklenmemiş</p>}
            </div>
            <div className="bg-surface-0 rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-text-primary mb-4">Hızlı Erişim</h2>
              <div className="flex flex-col gap-2 text-sm">
                {user.can("vehicles.fuel.view") && <Link href={`/admin/vehicles/${v.id}/fuel`} className="inline-flex items-center gap-2 text-text-secondary hover:text-brand-600"><span className="material-icons text-[18px] text-amber-600 dark:text-amber-400" aria-hidden="true">local_gas_station</span>Yakıt</Link>}
                {user.can("vehicles.audit") && <Link href={`/admin/vehicles/${v.id}/audit`} className="inline-flex items-center gap-2 text-text-secondary hover:text-brand-600"><span className="material-icons text-[18px] text-purple-600 dark:text-purple-400" aria-hidden="true">history</span>İşlem Geçmişi</Link>}
                <Link href={`/admin/vehicles/${v.id}/qr-print`} className="inline-flex items-center gap-2 text-text-secondary hover:text-brand-600"><span className="material-icons text-[18px] text-gray-600 dark:text-gray-300" aria-hidden="true">qr_code_2</span>QR Yazdır</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
