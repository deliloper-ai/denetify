"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Braces, Code, Heading2, Italic, List, ListOrdered, Minus, Redo2, Table, Underline, Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type RteVariable = { key: string; label: string };

function Btn({ onClick, title, children }: { onClick: () => void; title: string; children: React.ReactNode }) {
  return <button type="button" title={title} onMouseDown={(e) => e.preventDefault()} onClick={onClick} className="grid size-7 place-items-center rounded hover:bg-surface-2">{children}</button>;
}

/**
 * Hafif zengin metin editörü (contentEditable). Değeri gizli input ile forma gönderir.
 * Değişkenler {anahtar} biçiminde eklenir; sunucuda doldurulur.
 */
const SPECIAL = ["Ω", "µ", "≤", "≥", "Δ", "±", "°", "√", "∞", "π", "Σ", "×", "÷", "≈", "≠", "²", "³", "½", "‰", "→"];

export function RichText({ name, defaultValue = "", variables = [], minHeight = 160, placeholder, onChange }: {
  name: string; defaultValue?: string; variables?: RteVariable[]; minHeight?: number; placeholder?: string; onChange?: (html: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState(defaultValue);
  const [source, setSource] = useState(false);
  const [varsOpen, setVarsOpen] = useState(false);

  useEffect(() => { if (ref.current && !source) ref.current.innerHTML = html; /* yalnız mod değişiminde */ }, [source]); // eslint-disable-line react-hooks/exhaustive-deps

  const [charsOpen, setCharsOpen] = useState(false);
  const update = (h: string) => { setHtml(h); onChange?.(h); };
  const sync = () => update(ref.current?.innerHTML ?? "");
  const exec = (cmd: string, arg?: string) => { ref.current?.focus(); document.execCommand(cmd, false, arg); sync(); };
  const insertHtml = (h: string) => exec("insertHTML", h);

  return (
    <div className="rounded-lg border border-border bg-surface focus-within:border-brand">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-border px-1.5 py-1 text-muted">
        <Btn title="Kalın" onClick={() => exec("bold")}><Bold className="size-3.5" /></Btn>
        <Btn title="İtalik" onClick={() => exec("italic")}><Italic className="size-3.5" /></Btn>
        <Btn title="Altı çizili" onClick={() => exec("underline")}><Underline className="size-3.5" /></Btn>
        <Btn title="Başlık" onClick={() => exec("formatBlock", "h3")}><Heading2 className="size-3.5" /></Btn>
        <span className="mx-1 h-4 w-px bg-border" />
        <Btn title="Madde işaretli" onClick={() => exec("insertUnorderedList")}><List className="size-3.5" /></Btn>
        <Btn title="Numaralı" onClick={() => exec("insertOrderedList")}><ListOrdered className="size-3.5" /></Btn>
        <Btn title="Sola" onClick={() => exec("justifyLeft")}><AlignLeft className="size-3.5" /></Btn>
        <Btn title="Ortala" onClick={() => exec("justifyCenter")}><AlignCenter className="size-3.5" /></Btn>
        <Btn title="Sağa" onClick={() => exec("justifyRight")}><AlignRight className="size-3.5" /></Btn>
        <Btn title="Tablo ekle" onClick={() => insertHtml('<table style="width:100%"><tbody><tr><td>&nbsp;</td><td>&nbsp;</td></tr><tr><td>&nbsp;</td><td>&nbsp;</td></tr></tbody></table><p></p>')}><Table className="size-3.5" /></Btn>
        <Btn title="Yatay çizgi" onClick={() => exec("insertHorizontalRule")}><Minus className="size-3.5" /></Btn>
        <div className="relative">
          <Btn title="Özel karakter" onClick={() => setCharsOpen((v) => !v)}><span className="text-xs font-semibold">Ω</span></Btn>
          {charsOpen && (
            <div className="card absolute left-0 z-20 mt-1 grid w-48 grid-cols-5 gap-0.5 p-1 shadow-lg">
              {SPECIAL.map((c) => <button key={c} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setCharsOpen(false); exec("insertText", c); }} className="rounded py-1 text-sm text-fg hover:bg-surface-2">{c}</button>)}
            </div>
          )}
        </div>
        <Btn title="Geri al" onClick={() => exec("undo")}><Undo2 className="size-3.5" /></Btn>
        <Btn title="Yinele" onClick={() => exec("redo")}><Redo2 className="size-3.5" /></Btn>
        {variables.length > 0 && (
          <div className="relative">
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setVarsOpen((v) => !v)} className="ml-1 flex h-7 items-center gap-1 rounded px-2 text-xs hover:bg-surface-2">
              <Braces className="size-3.5" />Değişken ekle
            </button>
            {varsOpen && (
              <div className="card absolute left-0 z-20 mt-1 w-56 p-1 shadow-lg">
                {variables.map((v) => (
                  <button key={v.key} type="button" onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { setVarsOpen(false); insertHtml(v.key === "page_break" ? '<div style="page-break-before:always"></div><p></p>' : `<span data-var="${v.key}" class="rte-var">{${v.key}}</span>&nbsp;`); }}
                    className="block w-full rounded px-2 py-1.5 text-left text-xs text-fg hover:bg-surface-2">
                    {v.label} <span className="font-mono text-muted">{v.key === "page_break" ? "" : `{${v.key}}`}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <button type="button" onClick={() => { if (source) setHtml(html); else sync(); setSource((s) => !s); }} className={cn("ml-auto flex h-7 items-center gap-1 rounded px-2 text-xs hover:bg-surface-2", source && "text-brand")}>
          <Code className="size-3.5" />HTML
        </button>
      </div>
      {source ? (
        <textarea value={html} onChange={(e) => update(e.target.value)} className="block w-full resize-y bg-transparent p-3 font-mono text-xs outline-none" style={{ minHeight }} />
      ) : (
        <div ref={ref} contentEditable suppressContentEditableWarning onInput={sync} onBlur={sync} data-placeholder={placeholder}
          className="rte prose-sm max-w-none p-3 text-sm outline-none" style={{ minHeight }} />
      )}
      <input type="hidden" name={name} value={html} />
    </div>
  );
}
