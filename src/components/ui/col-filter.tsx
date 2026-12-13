"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { DateInput } from "./flatpickr";

const modern = "column-filter-input w-full min-w-0 px-1.5 py-1.5 text-xs leading-tight border border-surface-200 rounded bg-surface-0 text-text-primary placeholder:text-text-muted focus:ring-1 focus:ring-brand-600";
const modernSel = "column-filter-select block w-full max-w-[210px] mx-auto px-1.5 py-1 text-[11px] leading-tight border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-1 focus:ring-brand-600";
/** Teklifler/İş emirleri listesindeki orijinal süzgeç sınıfları */
export const FILTER_INPUT_MD = "column-filter-input w-full min-w-0 px-2 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-xs text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
export const FILTER_SELECT_MD = "column-filter-select block w-full mx-auto px-2 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-[11px] leading-tight text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
const classic = "h-10 w-full rounded border border-[#8190a3] bg-white px-2 text-xs font-bold text-[#0f172a] outline-none placeholder:font-bold placeholder:text-[#475569] focus:border-[#2563eb] dark:border-border dark:bg-surface dark:text-fg";

function useParam(name: string) {
  const router = useRouter(), pathname = usePathname(), sp = useSearchParams();
  const set = (v: string) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(name, v); else n.delete(name);
    n.delete("page");
    router.replace(`${pathname}?${n}`);
  };
  return [sp.get(name) ?? "", set] as const;
}

/** Sütun başlığı altındaki metin filtresi (yazdıkça 350ms gecikmeli) */
export function TextFilter({ name, placeholder, type = "text", v2, title, cls }: { name: string; placeholder?: string; type?: "text" | "date" | "number"; v2?: boolean; title?: string; cls?: string }) {
  const [cur, set] = useParam(name);
  const [v, setV] = useState(cur);
  const [synced, setSynced] = useState(cur);
  if (synced !== cur) { setSynced(cur); setV(cur); } // dışarıdan sıfırlanınca
  useEffect(() => { if (v === cur) return; const t = setTimeout(() => set(v), 350); return () => clearTimeout(t); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  // Orijinalde tarih süzgeci flatpickr (gg.aa.yyyy metin kutusu + takvim)
  if (type === "date") return <DateInput value={v} onChange={(x) => { setV(x); set(x); }} ariaLabel={placeholder ?? title} className={cls ?? (v2 ? modern : classic)} />;
  return <input type={type} title={title} aria-label={placeholder ?? title} value={v} onChange={(e) => setV(e.target.value)}
    placeholder={placeholder} className={cls ?? (v2 ? modern : classic)} />;
}

/** Sütun başlığı altındaki seçim filtresi ("Tümü" boş değerdir) */
export function SelectFilter({ name, options, all = "Tümü", className, v2, cls }: { name: string; options: { value: string | number; label: string }[]; all?: string; className?: string; v2?: boolean; cls?: string }) {
  const [cur, set] = useParam(name);
  return (
    <select aria-label={name} value={cur} onChange={(e) => set(e.target.value)} className={cn(cls ?? (v2 ? modernSel : cn(classic, "cursor-pointer pr-6")), className)}>
      <option value="">{all}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

/** Filtre satırı hücresi */
export function Fh({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <th className={cn("bg-[#f9fafb]/40 px-3 py-2 align-top", className)}>{children}</th>;
}
