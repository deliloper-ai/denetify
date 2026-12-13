"use client";

/* Orijinal /admin/vehicles/fleet (Alpine fleetDashboard) birebir karşılığı */
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import type { filoOzet } from "@/lib/vehicles";

type Ozet = Awaited<ReturnType<typeof filoOzet>>;
type Sonuc = { created?: number; skipped?: number; errors?: string[] } | null;
const formatDate = (d: string) => { if (!d) return "-"; const [y, m, day] = d.split("-"); return `${day}.${m}.${y}`; };
const typeLabel = (t: string) => ({ inspection: "Muayene", emission: "Emisyon", insurance: "Sigorta", kasko: "Kasko" } as Record<string, string>)[t] || t;
const kalanRenk = (n: number) => (n <= 0 ? "text-red-600 dark:text-red-400 font-bold" : n <= 7 ? "text-orange-600 dark:text-orange-400" : "text-green-600 dark:text-green-400");
const kalanYazi = (n: number) => (n <= 0 ? "Gecikmiş" : n + " gün");

export function VehicleFleet({ ilk }: { ilk: Ozet }) {
  const [veri, setVeri] = useState(ilk);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<Sonuc>(null);
  const s = veri.data.summary, upcoming = veri.data.upcoming;
  const gri = "text-gray-500 dark:text-gray-400", kirmizi = "text-red-600 dark:text-red-400";
  const cards = [
    { label: "Toplam Araç", value: s.total, hint: "Aktif: " + s.active, color: "text-text-primary" },
    { label: "Muayene Gecikmiş", value: s.inspection_overdue, hint: s.inspection_soon + " yaklaşan", color: s.inspection_overdue > 0 ? kirmizi : gri },
    { label: "Emisyon Gecikmiş", value: s.emission_overdue, hint: s.emission_soon + " yaklaşan", color: s.emission_overdue > 0 ? kirmizi : gri },
    { label: "Sigorta Bitmiş", value: s.insurance_overdue, hint: s.insurance_soon + " yaklaşan", color: s.insurance_overdue > 0 ? kirmizi : gri },
  ];
  useEffect(() => {
    if (!importOpen) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setImportOpen(false); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [importOpen]);

  async function load() {
    try {
      const res = await fetch("/api/vehicles/fleet/dashboard", { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const j = await res.json();
      if (j?.success) setVeri(j);
    } catch { toast.error("Araç özeti alınamadı; sayfayı yenileyin."); }
  }
  async function submitImport() {
    if (!importFile) return;
    setImporting(true); setImportResult(null);
    const fd = new FormData(); fd.append("file", importFile);
    try {
      const res = await fetch("/api/vehicles/fleet/import", { method: "POST", headers: { Accept: "application/json" }, body: fd });
      const json = await res.json();
      const dog = json.errors && typeof json.errors === "object" ? Object.values(json.errors).flat().map(String).filter(Boolean) : [];
      setImportResult(json.data || { errors: dog.length ? dog : [json.message || "İçe aktarma yapılamadı."] });
      if (json.success) setTimeout(load, 500);
    } finally { setImporting(false); }
  }

  return (
    <div className="space-y-4">
      <div className="bg-surface-0 shadow rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[36px] leading-none text-brand-600 dark:text-brand-400" aria-hidden="true">analytics</i> Filo Yönetimi </h1>
            <p className="text-text-muted mt-1 text-sm">Araç vade durumları ve yaklaşan işlemler</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/admin/vehicles/fleet/export-pdf" target="_blank" className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-lg text-sm"> <i className="material-icons text-[18px]" aria-hidden="true">picture_as_pdf</i> PDF İndir </a>
            <button onClick={() => setImportOpen(true)} className="inline-flex items-center gap-1.5 border border-surface-200 text-text-secondary hover:bg-surface-100 px-3 py-2 rounded-lg text-sm"> <i className="material-icons text-[18px]" aria-hidden="true">upload_file</i> CSV İçe Aktar </button>
            <Link href="/admin/vehicles" className="inline-flex items-center gap-1.5 border border-surface-200 text-text-secondary hover:bg-surface-100 px-3 py-2 rounded-lg text-sm"> <i className="material-icons text-[18px]" aria-hidden="true">list</i> Araç Listesi </Link>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="bg-surface-0 shadow rounded-lg p-4">
            <div className="text-xs text-text-muted">{c.label}</div>
            <div className={`text-2xl font-bold mt-1 ${c.color}`}>{c.value}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">{c.hint}</div>
          </div>
        ))}
      </div>
      <div className="bg-surface-0 shadow rounded-lg">
        <div className="px-4 py-3 border-b border-surface-200"> <h2 className="font-semibold text-text-primary text-sm">Yaklaşan Vadeler (30 gün)</h2> </div>
        <div className="p-4">
          {upcoming.length === 0 && <div className="text-sm text-text-muted">Yaklaşan vade yok 🎉</div>}
          {upcoming.length > 0 && <>
            <div className="sm:hidden divide-y divide-gray-300 dark:divide-gray-600 -mx-4">
              {upcoming.map((u) => (
                <div key={"m-" + u.vehicle_id + "_" + u.type} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"> <div className="font-medium text-text-primary">{u.plate_number}</div> <div className="text-xs text-text-muted truncate">{(u.brand || "") + " " + (u.model || "")}</div> </div>
                    <Link href={`/admin/vehicles/${u.vehicle_id}`} className="dz-dokunma shrink-0 px-3 py-1 text-brand-600 hover:underline text-sm dark:text-brand-400">Aç</Link>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs"> <span className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-text-secondary">{typeLabel(u.type)}</span> <span className="text-text-secondary">{formatDate(u.expiry_date)}</span> <span className={kalanRenk(u.days_until)}>{kalanYazi(u.days_until)}</span> </div>
                </div>
              ))}
            </div>
            <table className="hidden sm:table w-full text-sm">
              <thead> <tr className="text-left text-xs text-text-muted border-b border-gray-300 dark:border-gray-600"> <th className="py-2">Plaka</th> <th>Marka/Model</th> <th>Konu</th> <th>Bitiş</th> <th className="text-right">Kalan</th> <th></th> </tr> </thead>
              <tbody>
                {upcoming.map((u) => (
                  <tr key={u.vehicle_id + "_" + u.type} className="border-b border-gray-300 dark:border-gray-600 hover:bg-surface-100/40">
                    <td className="py-2 font-medium">{u.plate_number}</td>
                    <td className="text-xs text-text-muted">{(u.brand || "") + " " + (u.model || "")}</td>
                    <td><span>{typeLabel(u.type)}</span></td>
                    <td>{formatDate(u.expiry_date)}</td>
                    <td className="text-right"> <span className={kalanRenk(u.days_until)}>{kalanYazi(u.days_until)}</span> </td>
                    <td className="text-right"> <Link href={`/admin/vehicles/${u.vehicle_id}`} className="dz-dokunma px-3 text-brand-600 hover:underline text-xs dark:text-brand-400">Aç</Link> </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>}
        </div>
      </div>
      {importOpen && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50" onClick={(e) => { if (e.target === e.currentTarget) setImportOpen(false); }}>
          <div id="fleet-import-modal" role="dialog" aria-modal="true" aria-labelledby="fleet-import-baslik" className="bg-surface-0 rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
            <h3 id="fleet-import-baslik" className="text-lg font-semibold text-text-primary mb-3">CSV ile Toplu İçe Aktar</h3>
            <p className="text-xs text-text-muted mb-3"> Zorunlu sütunlar: <code>plate_number, vehicle_type (private|commercial)</code>. Opsiyonel: brand, model, model_year. En fazla 200 satır. </p>
            <input type="file" name="file" accept=".csv,text/csv,text/plain" onChange={(e) => setImportFile(e.target.files?.[0] ?? null)} className="w-full border border-surface-200 rounded-lg p-2 text-sm" />
            {importResult && (
              <div className="mt-3 text-xs bg-surface-50 rounded p-2">
                <div>Oluşturulan: <span>{importResult.created ?? 0}</span></div>
                <div>Atlandı: <span>{importResult.skipped ?? 0}</span></div>
                {Array.from(new Set(importResult.errors ?? [])).map((err) => <div key={err} className="text-red-500 dark:text-red-400">{err}</div>)}
              </div>
            )}
            <div className="flex gap-2 mt-4">
              <button onClick={() => setImportOpen(false)} className="flex-1 border border-surface-200 rounded-lg py-2 text-sm">İptal</button>
              <button onClick={submitImport} disabled={!importFile || importing} className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg py-2 text-sm"> {importing ? <span>Yükleniyor...</span> : <span>Yükle</span>} </button>
            </div>
          </div>
        </div>, document.body)}
    </div>
  );
}
