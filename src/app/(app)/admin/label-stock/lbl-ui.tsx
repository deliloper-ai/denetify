"use client";

/** Orijinal window.DzlLabels yardımcıları: sayfa düğmeleri, iskelet satırlar, sayaç biçimi */
export type Meta = { current_page: number; last_page: number; total: number; from: number; to: number };
export const fmt = (n: number) => Number(n || 0).toLocaleString("tr-TR");
const W = ["w-4", "w-24", "w-16", "w-32", "w-20", "w-16"];

export function Skeleton({ cols, rows }: { cols: number; rows: number }) {
  return <>{Array.from({ length: rows }, (_, i) => (
    <tr key={i} className="animate-pulse">{Array.from({ length: cols }, (_, c) => <td key={c} className="px-4 py-3"><div className={`h-3 ${W[c] || "w-16"} bg-surface-200 rounded`} /></td>)}</tr>
  ))}</>;
}

export function PageButtons({ meta, go }: { meta: Meta | null; go: (p: number) => void }) {
  if (!meta || meta.last_page <= 1) return null;
  let start = Math.max(1, meta.current_page - 2);
  const end = Math.min(meta.last_page, start + 4);
  start = Math.max(1, end - 4);
  return <>{Array.from({ length: end - start + 1 }, (_, i) => start + i).map((p) => (
    <button key={p} type="button" onClick={() => go(p)} className={`min-w-[36px] px-2 py-2 text-crm rounded border transition-colors ${p === meta.current_page ? "bg-brand-600 text-white border-brand-600" : "bg-surface-0 text-text-secondary border-surface-200 hover:bg-surface-100"}`}>{p}</button>
  ))}</>;
}

/** Orijinal liste alt bilgisi (mobil + masaüstü) */
export function Pager({ meta, go, unit }: { meta: Meta | null; go: (p: number) => void; unit: string }) {
  const showing = meta?.total ? `${meta.from}–${meta.to} / ${fmt(meta.total)} ${unit}` : `0 ${unit}`;
  const cur = meta?.current_page ?? 1, prevOff = cur <= 1, nextOff = !meta || cur >= meta.last_page;
  return (
    <div className="px-4 md:px-6 py-4 border-t border-surface-200">
      <div className="md:hidden space-y-3">
        <div className="text-sm text-center text-text-secondary"><span>{showing}</span></div>
        <div className="flex items-center justify-center gap-2">
          <button type="button" onClick={() => go(cur - 1)} disabled={prevOff} className="flex items-center justify-center w-10 h-10 border border-surface-200 rounded bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"><i className="material-icons text-base" aria-hidden="true">chevron_left</i></button>
          <div className="flex items-center gap-1"><PageButtons meta={meta} go={go} /></div>
          <button type="button" onClick={() => go(cur + 1)} disabled={nextOff} className="flex items-center justify-center w-10 h-10 border border-surface-200 rounded bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"><i className="material-icons text-base" aria-hidden="true">chevron_right</i></button>
        </div>
      </div>
      <div className="hidden md:flex items-center justify-between">
        <div className="text-sm text-text-secondary"><span>{showing}</span></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go(cur - 1)} disabled={prevOff} className="px-3 py-2 border border-surface-200 rounded bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-crm">Önceki</button>
          <div className="flex items-center gap-1"><PageButtons meta={meta} go={go} /></div>
          <button type="button" onClick={() => go(cur + 1)} disabled={nextOff} className="px-3 py-2 border border-surface-200 rounded bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-crm">Sonraki</button>
        </div>
      </div>
    </div>
  );
}

export const filterInput = "w-full px-1.5 py-1 text-[11px] leading-tight border border-surface-200 rounded bg-surface-0 text-text-primary placeholder:text-text-muted focus:ring-1 focus:ring-brand-600";
export const thCls = "px-4 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider";
export const normalizeCode = (raw: string) => {
  const url = raw.trim().match(/\/(?:scan|e)\/([^/?#\s]+)/i);
  return `DZL-${(url ? url[1] : raw).replace(/[^A-Za-z0-9]/g, "").toUpperCase().replace(/^DZL/, "")}`;
};
