"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type MiniRow = { key: string | number; search: string; group?: string; cells: React.ReactNode[] };

/** Detay sekmelerindeki küçük liste: Göster, (isteğe bağlı) seçim filtresi, arama, sayfalama */
export function MiniTable({ cols, rows, placeholder, groups, groupAll, empty }: {
  cols: { label: string; align?: "left" | "center" | "right"; nowrap?: boolean }[]; rows: MiniRow[]; placeholder: string;
  groups?: { value: string; label: string }[]; groupAll?: string; empty: { title: string; text?: string };
}) {
  const [per, setPer] = useState(10); const [page, setPage] = useState(1); const [q, setQ] = useState(""); const [g, setG] = useState("");
  const norm = (s: string) => s.toLocaleLowerCase("tr");
  const list = rows.filter((r) => (!g || r.group === g) && (!q || norm(r.search).includes(norm(q))));
  const pages = Math.max(1, Math.ceil(list.length / per)), cur = Math.min(page, pages);
  const sel = "rounded-md border border-surface-200 bg-surface-0 px-3 py-1.5 text-sm text-text-primary";
  return (
    <div className="overflow-hidden rounded-lg bg-surface-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-200 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-text-secondary"><span>Göster:</span>
            <select className={sel} value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }}>{[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}</select><span>kayıt</span></label>
          {groups && <select className={sel} value={g} onChange={(e) => { setG(e.target.value); setPage(1); }}><option value="">{groupAll}</option>{groups.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}
        </div>
        <div className="relative"><span className="material-icons absolute left-3 top-1/2 -translate-y-1/2 text-base text-gray-500">search</span>
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={placeholder} className="w-full rounded-md border border-surface-200 bg-surface-0 py-2 pl-10 pr-4 text-sm text-text-primary sm:w-64" /></div>
      </div>
      {list.length === 0 ? (
        <div className="px-6 py-12 text-center text-text-muted"><h3 className="mb-1 text-base font-medium text-text-primary">{empty.title}</h3>{empty.text && <p className="text-sm">{empty.text}</p>}</div>
      ) : (<>
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead className="border-b-2 border-surface-200 bg-surface-50"><tr>{cols.map((c) => (
            <th key={c.label} className={cn("px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-text-secondary", c.align === "center" ? "text-center" : c.align === "right" ? "text-right" : "text-left", c.nowrap && "whitespace-nowrap")}>{c.label}</th>))}</tr></thead>
          <tbody className="divide-y divide-surface-200">{list.slice((cur - 1) * per, cur * per).map((r) => (
            <tr key={r.key} className="hover:bg-surface-50">{r.cells.map((c, i) => <td key={i} className={cn("px-4 py-3", cols[i]?.align === "center" ? "text-center" : cols[i]?.align === "right" ? "text-right" : "")}>{c}</td>)}</tr>))}</tbody>
        </table></div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-200 px-4 py-3 text-sm text-text-secondary sm:px-5">
          <div>{list.length} kayıttan {(cur - 1) * per + 1}-{Math.min(cur * per, list.length)} arası</div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={cur <= 1} onClick={() => setPage(cur - 1)} className="inline-flex items-center rounded-md border border-surface-200 px-2 py-1 disabled:opacity-50"><span className="material-icons text-base">chevron_left</span>Önceki</button>
            <span>Sayfa {cur} / {pages}</span>
            <button type="button" disabled={cur >= pages} onClick={() => setPage(cur + 1)} className="inline-flex items-center rounded-md border border-surface-200 px-2 py-1 disabled:opacity-50">Sonraki<span className="material-icons text-base">chevron_right</span></button>
          </div>
        </div>
      </>)}
    </div>
  );
}
