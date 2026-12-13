"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { AlertDialog } from "@/components/ui/alert-dialog";

/** Gösterge paneli özelleştirme: widget gizleme ve aynı satır içinde sürükleyerek sıralama (tarayıcıda saklanır) */
type Prefs = { hidden: string[]; order: Record<string, number> };
const KEY = "dashboard-widgets";
const EMPTY = '{"hidden":[],"order":{}}';
const read = (): Prefs => { try { return JSON.parse(localStorage.getItem(KEY) ?? EMPTY); } catch { return JSON.parse(EMPTY); } };
const sub = (cb: () => void) => { window.addEventListener("dash-prefs", cb); return () => window.removeEventListener("dash-prefs", cb); };
const write = (p: Prefs) => { localStorage.setItem(KEY, JSON.stringify(p)); window.dispatchEvent(new Event("dash-prefs")); };

const Ctx = createContext<{ edit: boolean; setEdit: (v: boolean) => void; prefs: Prefs; drag: string | null; setDrag: (v: string | null) => void }>(null!);
// Orijinal data-widget-id / data-widget-title eşlemesi
const ORIG: Record<string, [string, string]> = {
  quick: ["quick-actions", "Hızlı Aksiyonlar"], summary: ["kpi-summary", "KPI Özeti"], trend: ["monthly-trend", "Aylık Trend"], kpi: ["general-stats", "Genel Sayılar"],
  devices: ["device-status", "Cihaz Durumu"], vehicles: ["vehicle-status", "Araç Durumu"], offers: ["offer-status", "Teklif Durumu"], wos: ["work-order-status", "İş Emri Durumu"],
  reports: ["report-status", "Rapor Durumu"], revenue: ["revenue-summary", "Gelir Özeti"], today: ["today-schedule", "Bugünün Programı"], approval: ["my-pending-approvals", "Onaylarım"],
  upcoming: ["upcoming-inspections", "Yaklaşan Kontroller"], topCompanies: ["top-companies", "En Aktif Firmalar"], topStaff: ["top-staff", "En Üretken Personeller"],
  activity: ["recent-activities", "Son Aktiviteler"], devAlerts: ["device-alerts", "Cihaz Uyarıları"], vehAlerts: ["vehicle-alerts", "Araç Uyarıları"],
};
const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-600";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [edit, setEdit] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);
  const [reset, setReset] = useState(false);
  const raw = useSyncExternalStore(sub, () => localStorage.getItem(KEY) ?? EMPTY, () => EMPTY);
  const prefs = JSON.parse(raw) as Prefs;
  useEffect(() => { document.body.classList.toggle("dashboard-editing", edit); return () => document.body.classList.remove("dashboard-editing"); }, [edit]);
  return (
    <Ctx.Provider value={{ edit, setEdit, prefs, drag, setDrag }}>
      {children}
      <div id="dashboard-customize-toolbar" role="toolbar" aria-label="Özelleştirme araçları" className={cn(edit ? "flex" : "hidden", "fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-full max-w-lg sm:w-auto bg-surface-0 border border-surface-200 rounded-xl shadow-2xl px-4 py-3 flex-wrap items-center justify-center gap-3")}>
        <span className="material-icons text-blue-600 dark:text-blue-400 text-[20px]" aria-hidden="true">tune</span>
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">Özelleştirme modu aktif</span>
        <span className="text-xs text-text-muted hidden sm:inline">• Sürükleyin ve gizleyin</span>
        <div className="w-px h-6 bg-surface-200 hidden sm:block" aria-hidden="true" />
        <button type="button" id="dashboard-customize-reset" onClick={() => setReset(true)} className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-surface-100 rounded-md transition-colors ${FOCUS}`}>
          <span className="material-icons text-[14px]" aria-hidden="true">restart_alt</span> Varsayılan </button>
        <button type="button" id="dashboard-customize-done" onClick={() => setEdit(false)} className={`inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-md transition-colors ${FOCUS}`}>
          <span className="material-icons text-[14px]" aria-hidden="true">check</span> Bitti </button>
      </div>
      <div id="dashboard-hidden-widgets" className={cn(!(edit && prefs.hidden.length) && "hidden", "mt-4 p-4 bg-surface-50 border border-blue-200 dark:border-blue-800 rounded-lg")} role="region" aria-label="Gizli widget'lar">
        <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 mb-2 flex items-center gap-1.5"><span className="material-icons text-[14px]" aria-hidden="true">visibility_off</span> Gizli widget&apos;lar </p>
        <div id="dashboard-hidden-list" className="flex flex-wrap gap-2">
          {prefs.hidden.map((h) => (
            <button key={h} type="button" onClick={() => write({ ...read(), hidden: read().hidden.filter((x) => x !== h) })}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-200 bg-white dark:bg-gray-800 hover:bg-blue-100 dark:hover:bg-blue-900/40 border border-blue-200 dark:border-blue-700 rounded-md transition-colors ${FOCUS}`}>
              <span className="material-icons text-[14px]" aria-hidden="true">add</span>{ORIG[h]?.[1] ?? h}</button>
          ))}
        </div>
      </div>
      <AlertDialog open={reset} tone="warning" title="Varsayılana Sıfırla" text="Dashboard düzeniniz rolünüze tanımlı varsayılan widget setine dönecek. Devam edilsin mi?"
        ok="Sıfırla" cancel="Vazgeç" onCancel={() => setReset(false)} onOk={() => { write(JSON.parse(EMPTY)); setReset(false); }} />
    </Ctx.Provider>
  );
}

export function CustomizeButton() {
  const { setEdit, edit } = useContext(Ctx);
  return (
    <button type="button" id="dashboard-customize-toggle" aria-pressed={edit} title="Widget'ları düzenle" onClick={() => setEdit(!edit)}
      className={`absolute top-1/2 -translate-y-1/2 right-4 inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 py-1.5 text-xs sm:text-sm font-medium text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-md backdrop-blur-sm transition-colors ${FOCUS}`}>
      <span id="dashboard-customize-icon" className="material-icons text-[16px]" aria-hidden="true">{edit ? "check" : "tune"}</span><span id="dashboard-customize-label" className="hidden sm:inline">{edit ? "Bitti" : "Özelleştir"}</span>
    </button>
  );
}

/** Tek widget sarmalayıcı: id ile gizlenir/sıralanır (orijinal .dashboard-widget + .widget-controls) */
export function W({ id, className, children }: { id: string; className?: string; children: React.ReactNode }) {
  const { prefs, drag, setDrag } = useContext(Ctx);
  const handle = useRef(false);
  const [wid, title] = ORIG[id] ?? [id, id];
  return (
    <div style={{ order: prefs.order[id] ?? 0 }} data-widget-id={wid} data-widget-title={title} draggable
      onDragStart={(e) => { if (!handle.current) { e.preventDefault(); return; } setDrag(id); }} onDragEnd={() => { handle.current = false; setDrag(null); }}
      onDragOver={(e) => { if (drag && drag !== id) e.preventDefault(); }}
      onDrop={() => {
        if (!drag || drag === id) return;
        const p = read(); const a = p.order[drag] ?? 0, b = p.order[id] ?? 0;
        write({ ...p, order: { ...p.order, [drag]: a === b ? b - 1 : b, [id]: a === b ? b : a } });
      }}
      className={cn("dashboard-widget", prefs.hidden.includes(id) && "widget-hidden", drag === id && "widget-sortable-ghost", className)}>
      <div className="widget-controls">
        <span className="widget-drag-handle" title="Sürükle" aria-hidden="true" onPointerDown={() => { handle.current = true; }} onPointerUp={() => { handle.current = false; }}>
          <span className="material-icons text-[14px]" aria-hidden="true">drag_indicator</span></span>
        <span className="widget-title-pill">{title}</span>
        <button type="button" className="widget-hide-btn focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-600" title="Gizle" aria-label={`${title} widget'ını gizle`}
          onClick={() => write({ ...read(), hidden: [...read().hidden, id] })}><span className="material-icons text-[14px]" aria-hidden="true">visibility_off</span></button>
      </div>
      {children}
    </div>
  );
}
