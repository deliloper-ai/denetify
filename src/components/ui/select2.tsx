"use client";

import { useEffect, useRef, useState } from "react";
import { trKatla } from "./aranabilir";

/** Orijinal jQuery select2 (tekli, allowClear) görünüm ve davranışı */
export function Select2({ id, name, options, value, onChange, placeholder, disabled, invalid }: {
  id: string; name?: string; options: string[]; value: string; onChange: (v: string) => void; placeholder: string; disabled?: boolean; invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [act, setAct] = useState(0);
  const root = useRef<HTMLSpanElement>(null), search = useRef<HTMLInputElement>(null), ul = useRef<HTMLUListElement>(null);
  const list = q ? options.filter((o) => trKatla(o).includes(trKatla(q))) : options;
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  useEffect(() => { ul.current?.querySelector(`[data-i="${act}"]`)?.scrollIntoView({ block: "nearest" }); }, [act]);
  const show = () => { if (disabled) return; setQ(""); setAct(Math.max(0, options.indexOf(value))); setOpen(true); setTimeout(() => search.current?.focus(), 0); };
  const pick = (v: string) => { onChange(v); setOpen(false); };
  return (
    <>
      <select id={id} name={name} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} tabIndex={-1} aria-hidden="true"
        // Orijinal: gizli select de form sınıflarını taşır; ilçe gibi kapatılabilen alanlarda disabled: sınıfları eklenir
        className={`w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600 ${disabled !== undefined ? "disabled:opacity-50 disabled:cursor-not-allowed " : ""}select2-hidden-accessible`}>
        <option value="" />{options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      <span ref={root} className={`select2 select2-container select2-container--default dz-s1${open ? " select2-container--open" : ""}${disabled ? " select2-container--disabled" : ""}`} style={{ width: "100%" }}>
        <span className="selection">
          <span className="select2-selection select2-selection--single" role="combobox" aria-haspopup="true" aria-expanded={open} aria-controls={`select2-${id}-container`} tabIndex={disabled ? -1 : 0} aria-disabled={!!disabled}
            style={invalid ? { borderColor: "#ef4444" } : undefined}
            onClick={() => (open ? setOpen(false) : show())}
            onKeyDown={(e) => { if (!open && (e.key === "Enter" || e.key === "ArrowDown" || e.key === " ")) { e.preventDefault(); show(); } }}>
            <span className="select2-selection__rendered" id={`select2-${id}-container`} role="textbox" aria-readonly="true" title={value || placeholder}>
              {value && !disabled && <button type="button" tabIndex={-1} className="select2-selection__clear" title="Remove all items" aria-label="Remove all items" onClick={(e) => { e.stopPropagation(); onChange(""); }}><span aria-hidden="true">×</span></button>}
              {value ? value : <span className="select2-selection__placeholder">{placeholder}</span>}
            </span>
            <span className="select2-selection__arrow" role="presentation"><b role="presentation" /></span>
          </span>
        </span>
        {open && (
          <span className="select2-dropdown select2-dropdown--below">
            <span className="select2-search select2-search--dropdown">
              <input ref={search} className="select2-search__field" type="search" tabIndex={0} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} role="searchbox" aria-autocomplete="list" value={q}
                onChange={(e) => { setQ(e.target.value); setAct(0); }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") { e.preventDefault(); setAct((a) => Math.min(list.length - 1, a + 1)); }
                  else if (e.key === "ArrowUp") { e.preventDefault(); setAct((a) => Math.max(0, a - 1)); }
                  else if (e.key === "Enter") { e.preventDefault(); if (list[act]) pick(list[act]); }
                  else if (e.key === "Escape") setOpen(false);
                }} />
            </span>
            <span className="select2-results">
              <ul ref={ul} className="select2-results__options" role="listbox">
                {list.length === 0 ? <li className="select2-results__option select2-results__message">No results found</li> : list.map((o, i) => (
                  <li key={o} data-i={i} role="option" aria-selected={o === value}
                    className={`select2-results__option select2-results__option--selectable${o === value ? " select2-results__option--selected" : ""}${i === act ? " select2-results__option--highlighted" : ""}`}
                    onMouseEnter={() => setAct(i)} onMouseUp={() => pick(o)}>{o}</li>
                ))}
              </ul>
            </span>
          </span>
        )}
      </span>
    </>
  );
}
