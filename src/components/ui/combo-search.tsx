"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Orijinal DÜZLEM "custom-select-wrapper" arama kutusu (Firma / Yetkili / Şube):
 * input[role=combobox] + altında #{id}-dropdown > #{id}-options[role=listbox] > [role=option]
 */
export type ComboOpt = { value: number | string; label: string; sub?: string | null };
const INPUT = "w-full px-3 py-2 border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
const trLower = (s: string) => s.toLocaleLowerCase("tr-TR");

export function ComboSearch({ id, name, options, value, onChange, placeholder, ariaLabel, required, variant = "default", invalid, square, initialText }: {
  id: string; name?: string; options: ComboOpt[]; value: string; onChange: (v: string) => void; placeholder: string; ariaLabel: string;
  required?: boolean; variant?: "company" | "default" | "official"; invalid?: boolean; square?: boolean;
  /** seçim yokken kutuda önceden yazılı arama metni (orijinal İSG kısayolu: eşleşmeyen firma adı) */
  initialText?: string;
}) {
  const cur = options.find((o) => String(o.value) === value);
  const [text, setText] = useState(cur?.label ?? initialText ?? "");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  // değer ya da seçenekler (sonradan yüklenen) değişince görünen metni eşitle
  const sig = `${value}|${cur?.label ?? ""}`;
  const [seen, setSeen] = useState(sig);
  if (seen !== sig) { setSeen(sig); setText(cur?.label ?? ""); }

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) { setOpen(false); setText(cur?.label ?? ""); } };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [open, cur]);

  const q = trLower(text.trim());
  const list = !q || text === cur?.label ? options : options.filter((o) => trLower(`${o.label} ${o.sub ?? ""}`).includes(q));
  const pick = (o: ComboOpt) => { onChange(String(o.value)); setText(o.label); setOpen(false); };

  return (
    <div ref={box} className="contents">
      {name && <input type="hidden" name={name} value={value} />}
      <input type="text" id={`${id}-search`} placeholder={placeholder} required={required} autoComplete="off" className={`${square ? INPUT.replace("rounded-lg", "rounded") : INPUT}${invalid ? " is-invalid" : ""}`}
        role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-controls={`${id}-options`} aria-expanded={open}
        aria-activedescendant={hi >= 0 ? `${id}-options-o${hi}` : undefined} value={text}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onChange={(e) => { setText(e.target.value); setOpen(true); setHi(-1); if (!e.target.value) onChange(""); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHi((h) => Math.min(list.length - 1, h + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
          else if (e.key === "Enter" && open) { e.preventDefault(); const o = list[hi >= 0 ? hi : 0]; if (o) pick(o); }
          else if (e.key === "Escape") { setOpen(false); setText(cur?.label ?? ""); }
        }} />
      <div id={`${id}-dropdown`} className={`${open ? "" : "hidden "}absolute z-50 w-full mt-1 bg-surface-0 border border-surface-200 ${square ? "rounded" : "rounded-lg"} shadow-lg max-h-60 overflow-y-auto`}>
        <div id={`${id}-options`} className="py-1" role="listbox" aria-label={ariaLabel}>
          {list.length === 0 ? <div className="px-4 py-2 text-sm text-text-muted" id={`${id}-options-o0`} role="option" aria-disabled="true" aria-selected={false}>Sonuç bulunamadı</div>
            : list.map((o, i) => variant === "company" ? (
              <div key={o.value} id={`${id}-options-o${i}`} role="option" aria-selected={i === hi} onMouseDown={(e) => { e.preventDefault(); pick(o); }}
                className="px-4 py-2 cursor-pointer hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors border-b border-gray-100 dark:border-gray-700 last:border-0 flex items-center gap-3 aria-selected:bg-brand-100 dark:aria-selected:bg-gray-600">
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 dark:text-blue-300 font-bold text-xs flex-shrink-0"> {o.label.charAt(0).toLocaleUpperCase("tr-TR")} </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-text-primary truncate">{o.label}</div>
                  {o.sub && <div className={`text-[10px] ${square ? "text-text-muted" : "text-gray-500 dark:text-gray-400"} font-mono`}>{o.sub}</div>}
                </div>
              </div>
            ) : variant === "official" ? (
              <div key={o.value} id={`${id}-options-o${i}`} role="option" aria-selected={i === hi} onMouseDown={(e) => { e.preventDefault(); pick(o); }}
                className="px-4 py-2 text-sm cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 text-text-primary aria-selected:bg-brand-100 dark:aria-selected:bg-gray-600">
                <div className="font-medium">{o.label}</div>{o.sub && <div className="text-xs text-gray-500 dark:text-gray-400">{o.sub}</div>}
              </div>
            ) : (
              <div key={o.value} id={`${id}-options-o${i}`} role="option" aria-selected={i === hi} data-value={o.value} data-text={o.label} onMouseDown={(e) => { e.preventDefault(); pick(o); }}
                className="px-4 py-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 border-b border-gray-100 dark:border-gray-700 last:border-b-0 aria-selected:bg-brand-100 dark:aria-selected:bg-gray-600">
                <div className="text-sm font-medium text-text-primary">{o.label}</div>
                {o.sub && <div className="text-xs text-text-muted">{o.sub}</div>}
              </div>
            ))}
        </div>
        <div id={`${id}-loading`} className="hidden px-4 py-2 text-sm text-text-muted text-center"><span className="material-icons text-base animate-spin" aria-hidden="true">refresh</span> Yükleniyor... </div>
      </div>
    </div>
  );
}
