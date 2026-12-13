"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type SelectOption = { value: string | number; label: string; hint?: string };

/**
 * Aranabilir, klavyeyle gezilebilir açılır liste. Formlarda gizli input ile değer gönderir.
 * 7'den fazla seçenekte arama kutusu görünür. Tr locale ile büyük/küçük harf duyarsız arar.
 */
export function Select({ name, id, options, value, defaultValue, onChange, placeholder = "Seçiniz", disabled, invalid, className, clearable, searchable }: {
  name?: string; id?: string; options: SelectOption[]; value?: string; defaultValue?: string | number | null; onChange?: (v: string) => void;
  placeholder?: string; disabled?: boolean; invalid?: boolean; className?: string; clearable?: boolean; searchable?: boolean;
}) {
  const [inner, setInner] = useState(defaultValue == null ? "" : String(defaultValue));
  const cur = value ?? inner;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null), search = useRef<HTMLInputElement>(null);
  const lid = useId();
  const showSearch = searchable ?? options.length > 7;
  const norm = (s: string) => s.toLocaleLowerCase("tr");
  const filtered = useMemo(() => (q ? options.filter((o) => norm(o.label).includes(norm(q))) : options), [q, options]);
  const selected = options.find((o) => String(o.value) === cur);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(false); setQ(""); } };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  const toggle = (next: boolean) => {
    setOpen(next); setQ("");
    if (next) { setActive(Math.max(0, options.findIndex((o) => String(o.value) === cur))); setTimeout(() => search.current?.focus(), 0); }
  };
  useEffect(() => { list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active]);

  const pick = (v: string) => { if (value === undefined) setInner(v); onChange?.(v); toggle(false); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) toggle(true); else setActive((a) => Math.min(filtered.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter" && open) { e.preventDefault(); const o = filtered[active]; if (o) pick(String(o.value)); }
    else if (e.key === "Escape") toggle(false);
  };

  return (
    <div ref={root} className={cn("relative", className)} onKeyDown={key}>
      {name && <input type="hidden" name={name} value={cur} />}
      <button type="button" id={id} disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-controls={lid} role="combobox"
        onClick={() => toggle(!open)}
        className={cn("input flex items-center justify-between gap-2 text-left", invalid && "border-danger", disabled && "cursor-not-allowed opacity-60", open && "border-brand ring-2 ring-brand/20")}>
        <span className={cn("truncate", !selected && "text-muted")}>{selected?.label ?? placeholder}</span>
        <span className="flex shrink-0 items-center gap-1">
          {clearable && selected && !disabled && <span role="button" aria-label="Temizle" tabIndex={-1} onClick={(e) => { e.stopPropagation(); pick(""); }} className="rounded p-0.5 text-muted hover:bg-surface-2"><X className="size-3.5" /></span>}
          <ChevronDown className={cn("size-4 text-muted transition-transform", open && "rotate-180")} />
        </span>
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full min-w-48 overflow-hidden rounded-lg border border-border bg-surface shadow-lg ring-1 ring-black/5 animate-in fade-in-0 zoom-in-95">
          {showSearch && (
            <div className="flex items-center gap-2 border-b border-border px-3">
              <Search className="size-4 text-muted" />
              <input ref={search} value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} placeholder="Ara…" className="h-9 w-full bg-transparent text-sm outline-none" />
            </div>
          )}
          <ul ref={list} id={lid} role="listbox" className="max-h-64 overflow-y-auto p-1">
            {placeholder && !showSearch && clearable !== false && cur !== "" && (
              <li role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => pick("")} className="cursor-pointer rounded-md px-2.5 py-1.5 text-sm text-muted hover:bg-surface-2">{placeholder}</li>
            )}
            {filtered.length === 0 && <li className="px-2.5 py-3 text-center text-sm text-muted">Sonuç yok</li>}
            {filtered.map((o, i) => {
              const sel = String(o.value) === cur;
              return (
                <li key={o.value} data-i={i} role="option" aria-selected={sel} onMouseEnter={() => setActive(i)} onClick={() => pick(String(o.value))}
                  className={cn("flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-sm", i === active && "bg-surface-2", sel && "font-medium text-brand")}>
                  <span className="min-w-0"><span className="block truncate">{o.label}</span>{o.hint && <span className="block truncate text-xs text-muted">{o.hint}</span>}</span>
                  {sel && <Check className="size-4 shrink-0" />}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
