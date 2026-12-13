"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AlertDialog } from "./alert-dialog";

export type MenuItem =
  | { kind?: "link"; href: string; icon: string; label: string; iconClass?: string; hover?: string; target?: string; color?: string; trail?: string }
  | { kind: "action"; run: () => Promise<unknown>; icon: string; label: string; iconClass?: string; hover?: string; danger?: boolean; confirm?: { title: string; text: string; ok?: string; cancel?: string; tone?: "danger" | "warning" | "info" | "success" }; success?: string; color?: string; trail?: string }
  | { kind: "event"; event: string; detail: unknown; icon?: string; label: string; iconClass?: string; hover?: string; danger?: boolean; color?: string; trail?: string }
  | { kind: "divider" }
  | { kind: "heading"; label: string };

/** Satır "⋮" menüsü — orijinaldeki gibi sabit konumlu açılır liste, silmede onay penceresi */
export function RowMenu({ items, variant }: { items: MenuItem[]; variant?: "wo" }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [ask, setAsk] = useState<Extract<MenuItem, { kind: "action" }> | null>(null);
  const [pending, start] = useTransition();
  const btn = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close); window.addEventListener("scroll", () => setOpen(false), { once: true, capture: true }); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const toggle = () => {
    const r = btn.current!.getBoundingClientRect();
    const h = items.length * 36 + 16;
    setPos({ left: Math.max(8, r.right - 192), top: r.bottom + h > window.innerHeight ? Math.max(8, r.top - h) : r.bottom + 4 });
    setOpen((o) => !o);
  };
  const run = (it: Extract<MenuItem, { kind: "action" }>) => start(async () => {
    try { await it.run(); if (it.success) toast.success(it.success); } catch (e) { if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e; toast.error((e as Error).message || "İşlem başarısız."); }
    setAsk(null); setOpen(false);
  });
  return (
    <div className="relative inline-block text-left">
      {/* İş emirleri (wo): orijinalde düğme renksiz, simge varsayılan 24px text-gray-600 */}
      <button ref={btn} type="button" aria-label="İşlemler" onClick={toggle} className={variant === "wo" ? "inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors" : "inline-flex h-8 w-8 items-center justify-center rounded-full text-text-muted hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-surface-100"}>
        <span className={variant === "wo" ? "material-icons text-gray-600 dark:text-gray-300" : "material-icons text-[20px]"} aria-hidden="true">more_vert</span>
      </button>
      {open && createPortal(
        <div ref={menu} style={pos} role="menu" aria-label="İşlemler" className="fixed z-[9999] w-48 rounded-lg bg-surface-0 shadow-xl border border-surface-200 dropdown-menu">
          <div className="py-1">
            {items.map((it, i) => {
              if (it.kind === "divider") return <div key={i} className="border-t border-gray-100 dark:border-gray-700 my-0.5" />;
              if (it.kind === "heading") return <div key={i} className="px-3 py-1 text-xs font-semibold text-text-muted uppercase">{it.label}</div>;
              // orijinal: <a> "flex items-center gap-2 px-3 py-2 text-sm …", <button> başa "w-full", sona "text-left"
              const danger = (it.kind === "action" || it.kind === "event") && !!it.danger;
              const wo = variant === "wo", py = wo ? "py-1.5" : "py-2";
              const body = danger ? (wo ? "text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700" : "text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20") : `${it.color ?? (wo ? "text-gray-700 dark:text-gray-200" : "text-text-secondary")} ${it.hover ?? "hover:bg-blue-50"} dark:hover:bg-gray-700`;
              const cls = it.kind === "link" || !it.kind ? `flex items-center gap-2 px-3 ${py} text-sm ${body} transition-colors` : danger && !wo ? `w-full flex items-center gap-2 px-3 ${py} text-sm ${body} text-left transition-colors` : `w-full flex items-center gap-2 px-3 ${py} text-sm ${body} transition-colors text-left`;
              const ic = it.icon ? <span className={cn("material-icons text-base", it.iconClass?.replace(/\btext-(\w+)-600\b/, "text-$1-600 dark:text-$1-400"))} aria-hidden="true">{it.icon}</span> : null;
              const tr = it.trail ? <span className="material-icons ml-auto text-[14px] opacity-60">{it.trail}</span> : null;
              if (it.kind === "event") return <button key={i} type="button" role="menuitem" className={cls} onClick={() => { setOpen(false); window.dispatchEvent(new CustomEvent(it.event, { detail: it.detail })); }}>{ic}{it.label}{tr}</button>;
              if (it.kind === "action") return <button key={i} type="button" role="menuitem" disabled={pending} className={cls} onClick={() => (it.confirm ? (setAsk(it), setOpen(false)) : run(it))}>{ic}{it.label}{tr}</button>;
              return <Link key={i} role="menuitem" href={it.href} target={it.target} className={cls} onClick={() => setOpen(false)}>{ic}{it.label}{tr}</Link>;
            })}
          </div>
        </div>, document.body)}
      <AlertDialog open={!!ask} tone={ask?.confirm?.tone ?? (ask?.danger ? "danger" : "warning")} title={ask?.confirm?.title ?? ""} text={ask?.confirm?.text}
        ok={ask?.confirm?.ok ?? "Onayla"} cancel={ask?.confirm?.cancel ?? "Vazgeç"} busy={pending} onOk={() => ask && run(ask)} onCancel={() => setAsk(null)} />
    </div>
  );
}
