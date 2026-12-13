"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

/** Orijinal tr-arama.js trKatla — Türkçe harf katlama ile arama */
const MAP: Record<string, string> = { İ: "i", I: "i", ı: "i", Ç: "c", ç: "c", Ğ: "g", ğ: "g", Ö: "o", ö: "o", Ş: "s", ş: "s", Ü: "u", ü: "u" };
export const trKatla = (s: string) => String(s ?? "").replace(/[İIıÇçĞğÖöŞşÜü]/g, (h) => MAP[h]).toLowerCase().replace(/̇/g, "");

/** Orijinal "data-aranabilir" select → .dz-ars birleşik kutu (gizli select + yazılabilir giriş + liste) */
export function Aranabilir({ id, name, options, value, onChange, placeholder, required, labelId }: {
  id: string; name?: string; options: { value: string; label: string }[]; value: string; onChange: (v: string) => void;
  placeholder: string; required?: boolean; labelId?: string;
}) {
  const lid = useId();
  const sel = options.find((o) => o.value === value);
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [act, setAct] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useMemo(() => (text ? options.filter((o) => trKatla(o.label).includes(trKatla(text))) : options), [text, options]);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(false); setText(null); } };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  const pick = (v: string) => { onChange(v); setOpen(false); setText(null); };
  return (
    <>
      <select id={id} name={name} required={required} value={value} onChange={(e) => onChange(e.target.value)} tabIndex={-1} aria-hidden="true" className="dz-ars-gizli">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <div ref={root} className="dz-ars" onClick={() => { setOpen(true); root.current?.querySelector("input")?.focus(); }}>
        <input className="dz-ars-giris" type="text" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={lid} autoComplete="off" autoCapitalize="off" spellCheck={false}
          aria-labelledby={labelId} aria-required={required || undefined} id={`${id}-ara`} placeholder={placeholder}
          value={text ?? (sel?.value ? sel.label : "")}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setText(e.target.value); setOpen(true); setAct(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setAct((a) => Math.min(list.length - 1, a + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setAct((a) => Math.max(0, a - 1)); }
            else if (e.key === "Enter" && open) { e.preventDefault(); if (list[act]) pick(list[act].value); }
            else if (e.key === "Escape") { setOpen(false); setText(null); }
          }} />
        <ul className={`dz-ars-liste${open ? "" : " hidden"}`} id={lid} role="listbox">
          {list.length === 0 ? <li className="dz-ars-bos">Sonuç bulunamadı</li> : list.map((o, i) => (
            <li key={o.value} role="option" aria-selected={i === act} className={`dz-ars-secenek${o.value === value ? " dz-ars-gecerli" : ""}`}
              onMouseEnter={() => setAct(i)} onMouseDown={(e) => { e.preventDefault(); pick(o.value); }}>{o.label}</li>
          ))}
        </ul>
        <span className="dz-ars-sr" role="status" aria-live="polite">{open ? `${list.length} sonuç` : ""}</span>
      </div>
    </>
  );
}
