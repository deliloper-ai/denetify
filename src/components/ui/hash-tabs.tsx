"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const sub = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };

/** Orijinal sekme yapısı: adres çubuğunda #anahtar, sayfa yenilenmeden geçiş */
export function HashTabs({ tabs, label }: { tabs: { key: string; label: string; count?: number; icon?: string; content: React.ReactNode }[]; label?: string }) {
  const hash = useSyncExternalStore(sub, () => window.location.hash.slice(1), () => "");
  const active = tabs.some((t) => t.key === hash) ? hash : tabs[0].key;
  return (
    <div className="rounded-lg bg-surface-0 shadow">
      <div className="border-b border-surface-200">
        <nav className="flex -mb-px overflow-x-auto scrollbar-hide" role="tablist" aria-label={label}>
          {tabs.map((t) => (
            <button key={t.key} id={`tab-${t.key}`} role="tab" aria-selected={t.key === active} tabIndex={t.key === active ? 0 : -1} type="button" onClick={() => { history.replaceState(null, "", `#${t.key}`); window.dispatchEvent(new HashChangeEvent("hashchange")); }}
              className={cn("flex-shrink-0 py-4 px-4 text-center border-b-2 font-medium text-sm whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2", t.key === active ? "border-blue-500 text-brand-600 dark:text-brand-400" : "border-transparent text-text-muted hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600")}>
              {t.icon && <svg className="w-5 h-5 inline-block mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={t.icon} /></svg>}
              {t.label}{t.count !== undefined && <span className="ml-2 px-2 py-0.5 text-xs font-semibold rounded-full bg-surface-100 text-text-secondary">{t.count}</span>}
            </button>
          ))}
        </nav>
      </div>
      {tabs.map((t) => <div key={t.key} role="tabpanel" aria-labelledby={`tab-${t.key}`} className={cn("p-6", t.key !== active && "hidden")}>{t.content}</div>)}
    </div>
  );
}
