"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { NavGroup } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");

export function CommandPalette({ nav, open, setOpen }: { nav: NavGroup[]; open: boolean; setOpen: (v: boolean) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(!open); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);
  // her açılışta yeniden bağlanır → arama durumu sıfırlanır
  return open ? <Palette nav={nav} setOpen={setOpen} /> : null;
}

function Palette({ nav, setOpen }: { nav: NavGroup[]; setOpen: (v: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.focus(); }, []);

  const items = useMemo(() => {
    const all = nav.flatMap((g) => g.items.flatMap((i) => (i.children?.length ? i.children.map((c) => ({ ...c, group: i.label })) : [{ ...i, group: g.label ?? "Genel" }])));
    return q ? all.filter((i) => norm(i.label + " " + i.group).includes(norm(q))) : all;
  }, [nav, q]);

  const go = (href: string) => { setOpen(false); router.push(href); };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[12vh]" onClick={() => setOpen(false)}>
      <div className="card w-full max-w-lg overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 text-muted" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => { setQ(e.target.value); setIdx(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, items.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              if (e.key === "Enter" && items[idx]) go(items[idx].href);
            }}
            placeholder="Sayfa ara…"
            className="h-12 flex-1 bg-transparent text-sm outline-none"
          />
          <kbd className="rounded border border-border px-1.5 text-[10px] text-muted">ESC</kbd>
        </div>
        <ul className="max-h-80 overflow-y-auto p-1">
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">Sonuç yok</li>}
          {items.map((i, n) => (
            <li key={i.href}>
              <button
                onMouseEnter={() => setIdx(n)}
                onClick={() => go(i.href)}
                className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm", n === idx && "bg-surface-2")}
              >
                <Icon name={i.icon} className="size-4 text-muted" />
                <span className="flex-1">{i.label}</span>
                <span className="text-xs text-muted">{i.group}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
