"use client";

import { useEffect, useId, useRef, useState } from "react";
import { trKatla } from "@/components/ui/aranabilir";

export type TagItem = { id: number | string; name: string; [k: string]: unknown };

/**
 * Orijinal window.TagMultiSelect (çoklu/tekli etiket seçici) — aynı DOM ve sınıflar.
 * fetcher: (arama, adet) → öğeler. Boş aramada initialPerPage, yazınca perPage kadar ister.
 */
export function TagMultiSelect({ value, onChange, fetcher, items, placeholder = "Seçiniz...", subField, multiple = true, labelledBy, dataField, invalid, perPage = 20, initialPerPage = 10, debounceMs = 250, emptyText = "Sonuç bulunamadı", inputId, id }: {
  value: TagItem[]; onChange: (v: TagItem[]) => void; fetcher?: (q: string, n: number) => Promise<TagItem[]>; items?: TagItem[];
  placeholder?: string; subField?: string; multiple?: boolean; labelledBy?: string; dataField?: string; invalid?: boolean;
  perPage?: number; initialPerPage?: number; debounceMs?: number; emptyText?: string; inputId?: string;
  /** orijinalde kitaplık Blade'deki kabı (ör. #ds-select-sector) doğrudan tag-ms-container yapar */
  id?: string;
}) {
  const uid = `tagms-${useId().replace(/:/g, "")}`;
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [opts, setOpts] = useState<TagItem[]>([]);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(-1);
  const [error, setError] = useState(false);
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), ver = useRef(0);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) { setOpen(false); setActive(-1); setQ(""); } };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const search = async (s: string) => {
    setActive(-1); setOpen(true); setError(false);
    if (items) { const n = trKatla(s); setOpts(items.filter((i) => !n || trKatla(String(i.name)).includes(n) || (subField && trKatla(String(i[subField] ?? "")).includes(n)))); return; }
    const v = ++ver.current;
    setLoading(true);
    try { const r = await fetcher!(s, s ? perPage : initialPerPage); if (v === ver.current) setOpts(r); }
    catch { if (v === ver.current) setError(true); }
    finally { if (v === ver.current) setLoading(false); }
  };
  const isSel = (i: TagItem) => value.some((x) => String(x.id) === String(i.id));
  const toggle = (i: TagItem) => {
    if (!multiple) { onChange([i]); setOpen(false); setQ(""); return; }
    onChange(isSel(i) ? value.filter((x) => String(x.id) !== String(i.id)) : [...value, i]);
  };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") { setOpen(false); setActive(-1); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { search(q.trim()); return; }
      if (!opts.length) return;
      let n = active + (e.key === "ArrowDown" ? 1 : -1);
      if (n < 0) n = opts.length - 1; if (n >= opts.length) n = 0;
      setActive(n); document.getElementById(`${uid}-opt-${n}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && open && active >= 0) { e.preventDefault(); if (opts[active]) toggle(opts[active]); }
    else if (e.key === "Backspace" && multiple && !q && value.length) onChange(value.slice(0, -1));
  };

  return (
    <div ref={box} id={id} role="group" aria-labelledby={labelledBy} data-field={dataField} className={`tag-ms-container${multiple ? "" : " tag-ms-single"}`}>
      <div className={`tag-ms-wrap${invalid ? " is-invalid" : ""}`} onClick={(e) => {
        if ((e.target as HTMLElement).classList.contains("tag-ms-x")) return;
        input.current?.focus(); if (!open) search("");
      }}>
        <span className="material-icons tag-ms-chevron" aria-hidden="true">expand_more</span>
        {multiple && value.map((t) => (
          <span key={String(t.id)} className="tag-ms-tag" data-id={String(t.id)}>{t.name}
            <button type="button" className="tag-ms-x" data-id={String(t.id)} aria-label={`${t.name} öğesini kaldır`} onClick={() => toggle(t)}>×</button>
          </span>
        ))}
        <input ref={input} id={inputId} type="text" className="tag-ms-input" autoComplete="off" role="combobox" aria-autocomplete="list" aria-haspopup="listbox"
          aria-expanded={open} aria-controls={`${uid}-list`} aria-labelledby={labelledBy} aria-activedescendant={active >= 0 ? `${uid}-opt-${active}` : undefined}
          placeholder={value.length ? "" : placeholder} value={!multiple && !open && value[0] ? value[0].name : q}
          onFocus={() => { if (!open) search(multiple ? q.trim() : ""); }} onKeyDown={onKey}
          onChange={(e) => { setQ(e.target.value); clearTimeout(timer.current); const s = e.target.value.trim(); timer.current = setTimeout(() => search(s), items ? 0 : debounceMs); }} />
      </div>
      <div className="tag-ms-dropdown" id={`${uid}-list`} role={open && !loading && opts.length ? "listbox" : undefined} aria-multiselectable={multiple || undefined} style={{ display: open ? "block" : "none" }}
        onMouseDown={(e) => { e.preventDefault(); const o = (e.target as HTMLElement).closest<HTMLElement>(".tag-ms-opt"); if (!o) return; const it = opts.find((x) => String(x.id) === o.dataset.id); if (it) toggle(it); }}>
        {loading ? <div className="tag-ms-loading"><span className="material-icons text-base animate-spin">refresh</span> Yükleniyor...</div>
          : error ? <div className="tag-ms-empty">Yükleme hatası</div>
          : !opts.length ? <div className="tag-ms-empty">{emptyText}</div>
          : opts.map((o, i) => {
            const sel = isSel(o), sub = subField ? o[subField] : null;
            return (
              <div key={String(o.id)} className={`tag-ms-opt ${sel ? "is-selected" : ""}${i === active ? " is-active" : ""}`} role="option" id={`${uid}-opt-${i}`} aria-selected={sel} data-id={String(o.id)}>
                <div className="tag-ms-opt-avatar" aria-hidden="true">{(String(o.name).charAt(0) || "?").toLocaleUpperCase("tr")}</div>
                <div className="tag-ms-opt-body">
                  <div className="tag-ms-opt-label">{o.name}</div>
                  {sub ? <div className="tag-ms-opt-sub">{String(sub)}</div> : null}
                </div>
                <span className="tag-ms-opt-check" aria-hidden="true" />
              </div>
            );
          })}
      </div>
    </div>
  );
}
