"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

// İş emirleri ve raporlar araç çubuğunda orijinal, "Göster" etiketini ayrı bir "flex items-center gap-3" kutusuna sarar
const Sar = ({ wo, children }: { wo: boolean; children: React.ReactNode }) => wo ? <div className="flex items-center gap-3">{children}</div> : <>{children}</>;

export function DtToolbar({ filterKeys, icon = true, variant }: { filterKeys: string[]; icon?: boolean; variant?: "wo" | "rp" }) {
  if (variant) icon = false;
  const router = useRouter(), pathname = usePathname(), sp = useSearchParams();
  const active = filterKeys.filter((k) => sp.get(k)).length;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Sar wo={!!variant}><label className="flex items-center gap-2 text-sm text-text-secondary">
        {icon && <span className="material-icons text-[16px] text-text-muted">view_list</span>}
        <span className="hidden sm:inline">Göster:</span>
        <select id="per-page" value={sp.get("per") ?? "25"} aria-label="Sayfa başına kayıt" className={variant === "rp" ? "px-3 py-1.5 border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 text-crm" : variant === "wo" ? "dz-wo-select16 px-3 py-1.5 border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 text-sm" : "rounded-md border border-surface-200 bg-surface-0 px-2.5 py-1.5 text-sm text-text-primary"}
          onChange={(e) => { const n = new URLSearchParams(sp.toString()); n.set("per", e.target.value); n.delete("page"); router.replace(`${pathname}?${n}`); }}>
          {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <span className={icon ? "text-text-muted" : "hidden sm:inline"}>kayıt</span>
      </label></Sar>
      {active > 0 && (
        <button type="button" className={variant === "wo" ? "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-sm font-medium text-text-secondary bg-surface-0 border border-surface-200 rounded-md hover:bg-surface-100 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-600" : "inline-flex items-center justify-center gap-1.5 rounded-md border border-surface-200 bg-surface-0 px-3.5 py-1.5 text-sm font-medium text-text-secondary hover:bg-surface-100"}
          onClick={() => { const n = new URLSearchParams(sp.toString()); filterKeys.forEach((k) => n.delete(k)); n.delete("page"); router.replace(`${pathname}${n.size ? `?${n}` : ""}`); }}>
          <span className="material-icons text-[16px]">filter_alt_off</span><span>Filtreyi temizle (<span id="clear-filters-count">{active}</span>)</span>
        </button>
      )}
    </div>
  );
}
