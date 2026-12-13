"use client";

/* Orijinal /admin/devices/{id}/maintenance (loadRecords / renderRecords) birebir karşılığı */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { DateInput } from "@/components/ui/flatpickr";
import type { KayitJson } from "@/lib/devices";

type Sayfa = { total: number; per_page: number; current_page: number; last_page: number };
const recordTypes: Record<string, { icon: string; label: string }> = { maintenance: { icon: "settings", label: "Bakım" }, verification: { icon: "verified", label: "Doğrulama" }, calibration: { icon: "architecture", label: "Kalibrasyon" } };
const statusConfig = {
  suitable: { label: "Uygun", icon: "check_circle", bg: "bg-green-100 dark:bg-green-900/30", text: "text-green-800 dark:text-green-200", ic: "text-green-700 dark:text-green-300" },
  minor: { label: "Minör", icon: "warning", bg: "bg-yellow-100 dark:bg-yellow-900/30", text: "text-yellow-800 dark:text-yellow-200", ic: "text-yellow-700 dark:text-yellow-300" },
  unsuitable: { label: "Uygun Değil", icon: "cancel", bg: "bg-red-100 dark:bg-red-900/30", text: "text-red-800 dark:text-red-200", ic: "text-red-700 dark:text-red-300" },
};
const formatDate = (s: string | null) => { if (!s) return "-"; const d = new Date(s); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const hasMoreOf = (p?: Sayfa) => !!p && (p.current_page || 0) < (p.last_page || 0);

export function MaintenanceTimeline({ device, lastDates, ilk, initialType, canCertificate }: {
  device: { id: number; name: string; manufacturer: string | null; model: string | null; serial_number: string | null };
  lastDates: Record<string, string | null>; ilk: { data: KayitJson[]; pagination: Sayfa }; initialType: string; canCertificate: boolean;
}) {
  const id = device.id;
  const [filters, setFilters] = useState({ record_type: initialType, start_date: "", end_date: "" });
  const [kayitlar, setKayitlar] = useState(ilk.data);
  const [toplam, setToplam] = useState(ilk.pagination.total);
  const [hasMore, setHasMore] = useState(hasMoreOf(ilk.pagination));
  const [sayfa, setSayfa] = useState(1);
  const [ekYukleniyor, setEkYukleniyor] = useState(false);
  const [silinecek, setSilinecek] = useState<number | null>(null);
  const [uretilen, setUretilen] = useState<number | null>(null);
  const ilkSefer = useRef(true);

  useEffect(() => {
    const b = sessionStorage.getItem("dz_bekleyen_toast");
    if (b) { sessionStorage.removeItem("dz_bekleyen_toast"); toast.success(b); }
  }, []);

  async function yukle(f: typeof filters, page: number, append: boolean) {
    if (append) setEkYukleniyor(true);
    try {
      const params = new URLSearchParams({ device_id: String(id), per_page: "10", page: String(page), ...f });
      const r = await fetch(`/api/device-maintenance-records?${params}`, { headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error("Kayıtlar yüklenemedi");
      const j = await r.json();
      const p: Sayfa = j.pagination || {};
      setToplam(p.total ?? (j.data || []).length);
      setHasMore(hasMoreOf(p));
      setKayitlar((o) => (append ? [...o, ...(j.data || [])] : j.data || []));
      setSayfa(page);
    } catch { toast.error("Kayıtlar yüklenirken hata oluştu"); } finally { setEkYukleniyor(false); }
  }
  useEffect(() => {
    if (ilkSefer.current) { ilkSefer.current = false; return; }
    queueMicrotask(() => yukle(filters, 1, false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  async function sil() {
    const rid = silinecek; setSilinecek(null);
    try {
      const r = await fetch(`/api/device-maintenance-records/${rid}`, { method: "DELETE", headers: { Accept: "application/json" } });
      if (!r.ok) { const h = await r.json().catch(() => ({})); toast.error(h.message || "Silme işlemi sırasında bir hata oluştu"); return; }
      toast.success("Kayıt başarıyla silindi");
      yukle(filters, 1, false);
    } catch { toast.error("Silme işlemi sırasında bir hata oluştu"); }
  }
  async function sertifika(rid: number) {
    setUretilen(rid);
    try {
      const r = await fetch(`/api/device-maintenance-records/${rid}/certificate`, { method: "POST", headers: { Accept: "application/json" } });
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.message || "Sertifika üretilemedi.");
      const url = j.data?.download_url;
      if (!url) throw new Error("PDF bağlantısı alınamadı.");
      window.open(url, "_blank");
      toast.success("Doğrulama kaydı PDF hazır.");
    } catch (e) { toast.error("Hata: " + (e as Error).message); } finally { setUretilen(null); }
  }

  const createHref = `/admin/devices/${id}/maintenance/create${initialType ? `?type=${initialType}` : ""}`;
  const stat = (k: string, l: string, ic: string, kutu: string) => (
    <div className="bg-surface-0 p-3 sm:p-5 shadow rounded-lg border border-surface-200">
      <div className="flex flex-col sm:flex-row items-center max-sm:text-center gap-2 sm:gap-4">
        <div className={`w-10 h-10 shrink-0 rounded-full ${kutu} flex items-center justify-center`}> <span className="material-icons text-xl" aria-hidden="true">{ic}</span> </div>
        <div> <p className="text-[10px] sm:text-xs font-semibold text-gray-500 uppercase tracking-wider dark:text-gray-400">{l}</p> <p id={`stat-last-${k}`} className="text-xs sm:text-lg font-bold text-text-primary whitespace-nowrap">{lastDates[k] || "-"}</p> </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div id="loading" className="hidden" />
      <div id="content-container">
        <div>
          <div className="bg-surface-0 shadow rounded-lg p-6 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
              <div className="mb-4 sm:mb-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">Bakım, doğrulama ve kalibrasyon geçmişi</p>
                <h1 className="text-2xl font-bold text-text-primary flex items-center min-w-0"> <i className="material-icons mr-2 text-[32px] leading-none text-brand-600 shrink-0" aria-hidden="true">timeline</i> <span id="deviceName" className="min-w-0 break-words">{device.name}</span> </h1>
                <p id="deviceInfo" className="text-text-secondary mt-1 font-medium">{`${device.manufacturer || ""} ${device.model || ""} ${device.serial_number ? `(${device.serial_number})` : ""}`}</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <button type="button" onClick={() => window.history.back()} className="bg-surface-0 text-text-secondary px-4 py-2 border border-surface-200 rounded-lg flex items-center transition-colors hover:bg-surface-100"> <span className="material-icons text-lg mr-2" aria-hidden="true">arrow_back</span> Geri Dön </button>
                <Link id="createRecordBtn" href={createHref} className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg flex items-center transition-colors"> <span className="material-icons text-lg mr-2" aria-hidden="true">add</span> Yeni Kayıt Ekle </Link>
              </div>
            </div>
          </div>
        </div>
        <div>
          <div className="grid grid-cols-3 gap-2 sm:gap-6 mb-6">
            {stat("maintenance", "Son Bakım", "settings", "bg-brand-50 dark:bg-brand-900/30 text-blue-600 dark:text-blue-400")}
            {stat("verification", "Son Doğrulama", "verified", "bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-200")}
            {stat("calibration", "Son Kalibrasyon", "architecture", "bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-200")}
          </div>
          <div className="bg-surface-0 shadow rounded-lg px-4 md:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative min-w-[200px]">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 material-icons text-gray-500 dark:text-gray-400 text-base">filter_list</span>
                <select id="recordTypeFilter" aria-label="Kayıt türüne göre süz" value={filters.record_type} onChange={(e) => setFilters({ ...filters, record_type: e.target.value })} className="w-full pl-10 pr-4 py-2 text-sm bg-surface-0 border border-surface-200 rounded-md focus:ring-2 focus:ring-blue-500 appearance-none text-text-primary">
                  <option value="">Tüm Kayıtlar</option> <option value="maintenance">Bakım İşlemleri</option> <option value="verification">Doğrulama İşlemleri</option> <option value="calibration">Kalibrasyon İşlemleri</option>
                </select>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
                <label className="flex flex-col gap-0.5 min-w-0"> <span className="text-[11px] font-medium text-text-muted">Başlangıç tarihi</span> <DateInput id="startDateFilter" value={filters.start_date} onChange={(v) => setFilters({ ...filters, start_date: v })} className="min-w-0 w-full px-3 py-1.5 text-sm bg-surface-0 border border-surface-200 rounded-md focus:ring-2 focus:ring-blue-500 text-text-primary" /> </label>
                <label className="flex flex-col gap-0.5 min-w-0"> <span className="text-[11px] font-medium text-text-muted">Bitiş tarihi</span> <DateInput id="endDateFilter" value={filters.end_date} onChange={(v) => setFilters({ ...filters, end_date: v })} className="min-w-0 w-full px-3 py-1.5 text-sm bg-surface-0 border border-surface-200 rounded-md focus:ring-2 focus:ring-blue-500 text-text-primary" /> </label>
              </div>
            </div>
            <div className="text-sm text-text-secondary font-medium"> Toplam <span id="recordCount" className="text-blue-600 font-bold dark:text-blue-400">{toplam}</span> kayıt bulundu </div>
          </div>
          <div className="pb-12">
            <div id="recordsList" className="dz-timeline">
              {kayitlar.map((record) => {
                const type = recordTypes[record.record_type] || { label: "İşlem", icon: "build" };
                const nokta = record.status === "suitable" ? "ok" : record.status === "unsuitable" ? "bad" : "warn";
                const yapan = record.performed_by?.name || "Belirtilmedi";
                const firma = record.performed_by_company || "", aciklama = record.description || "";
                const belgeVar = !!record.view_url;
                const vd = record.verification_data as { points?: unknown[]; checks?: unknown[] } | null;
                const sertifikaVar = !belgeVar && canCertificate && !!vd && (!!vd.points?.length || !!vd.checks?.length);
                const c = statusConfig[record.status as keyof typeof statusConfig] || statusConfig.suitable;
                return (
                  <article key={record.id} className="dz-timeline__item">
                    <span className={`dz-timeline__dot dz-timeline__dot--${nokta}`} />
                    <div className="dz-card group">
                      <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3 border-b border-surface-200">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="material-icons text-[20px] text-text-muted shrink-0" aria-hidden="true">{type.icon}</span>
                          <div className="min-w-0"> <div className="text-sm font-semibold text-text-primary sm:truncate">{type.label}</div> <div className="text-xs text-text-muted whitespace-nowrap">{formatDate(record.performed_date)}</div> </div>
                        </div>
                        <div className="flex items-center gap-1 sm:gap-2 shrink-0 self-end sm:self-auto">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${c.bg} ${c.text}`}> <span className={`material-icons text-sm mr-1 ${c.ic}`} aria-hidden="true">{c.icon}</span> {c.label} </span>
                          <Link href={`/admin/devices/${id}/maintenance/${record.id}/edit`} title="Kaydı düzenle" className="dm-eylem text-text-muted hover:text-brand-600 rounded transition-colors"> <span className="material-icons text-[18px]" aria-hidden="true">edit</span> </Link>
                          <button onClick={() => setSilinecek(record.id)} title="Kaydı sil" className="dm-eylem text-text-muted hover:text-red-600 rounded transition-colors dark:hover:text-red-400"> <span className="material-icons text-[18px]" aria-hidden="true">delete_outline</span> </button>
                        </div>
                      </div>
                      {aciklama && <div className="px-4 py-3 text-sm text-text-secondary leading-relaxed">{aciklama}</div>}
                      <div className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${aciklama ? "border-t border-surface-200" : ""}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-brand-50 dark:bg-brand-900/30 text-brand-700 flex items-center justify-center text-[11px] font-semibold shrink-0 dark:text-brand-300"> {yapan.charAt(0).toUpperCase()} </span>
                          <span className="text-xs text-text-secondary truncate"> {yapan}{firma ? <> <span className="text-text-muted">· {firma}</span></> : null} </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {record.next_due_date && <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-medium dark:bg-amber-900/30 dark:text-amber-200"> <span className="material-icons text-[13px]" aria-hidden="true">event</span> Sonraki: {formatDate(record.next_due_date)} </span>}
                          {belgeVar && <a href={record.view_url!} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-brand-700 bg-brand-50 dark:bg-brand-900/30 rounded-lg hover:bg-brand-100 transition-colors dark:text-brand-300"> <span className="material-icons text-[15px]" aria-hidden="true">attachment</span> Belge </a>}
                          {sertifikaVar && <button type="button" disabled={uretilen === record.id} onClick={() => sertifika(record.id)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-purple-700 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors dark:bg-purple-900/30 dark:text-purple-200 dark:hover:bg-purple-900/40">
                            {uretilen === record.id ? <><span className="material-icons text-sm animate-spin" aria-hidden="true">autorenew</span> Üretiliyor...</> : <> <span className="material-icons text-[15px]" aria-hidden="true">picture_as_pdf</span> Doğrulama Kaydı </>}
                          </button>}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
              {kayitlar.length === 0 && (
                <div className="text-center py-16 px-4">
                  <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/20 rounded-full flex items-center justify-center mx-auto mb-4"> <span className="material-icons text-4xl text-blue-500 dark:text-blue-400" aria-hidden="true">history</span> </div>
                  <h3 className="text-lg font-bold text-text-primary mb-1">Henüz Kayıt Yok</h3>
                  <p className="text-text-muted max-w-md mx-auto text-sm"> Bu cihaz için ilk <strong>bakım</strong>, <strong>ara doğrulama</strong> veya <strong>kalibrasyon</strong> işlemini buradan ekleyebilirsiniz. </p>
                  <Link href={`/admin/devices/${id}/maintenance/create`} className="inline-flex items-center gap-1.5 mt-5 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium shadow-sm"> <span className="material-icons text-[18px]" aria-hidden="true">add_circle</span> İlk Kaydı Ekle </Link>
                </div>
              )}
            </div>
            <div id="loadMoreContainer" className={`mt-8 flex justify-center${hasMore ? "" : " hidden"}`}>
              {!ekYukleniyor && <button id="loadMoreBtn" onClick={() => !ekYukleniyor && hasMore && yukle(filters, sayfa + 1, true)} className="inline-flex items-center px-6 py-2 bg-surface-0 border border-surface-200 rounded-full text-sm font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors shadow-sm group"> <span className="material-icons text-gray-500 dark:text-gray-400 group-hover:text-blue-500 mr-2 transition-colors" aria-hidden="true">expand_more</span> Daha Fazla Göster </button>}
              <div id="loadMoreLoading" className={ekYukleniyor ? "" : "hidden"}> <div className="flex items-center gap-2 text-gray-500 italic dark:text-gray-400"> <span className="material-icons animate-spin text-sm" aria-hidden="true">refresh</span> Yükleniyor... </div> </div>
            </div>
          </div>
        </div>
      </div>
      <AlertDialog open={silinecek !== null} tone="danger" title="Kaydı Sil" text="Bu bakım kaydını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz." ok="Sil" cancel="İptal" onOk={sil} onCancel={() => setSilinecek(null)} />
    </div>
  );
}
