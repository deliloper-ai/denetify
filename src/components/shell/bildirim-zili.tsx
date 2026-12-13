"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { ZilBildirim } from "@/lib/bildirim";

/* Orijinal üst çubuk bildirim zili (#bildirim-paneli) ile aynı DOM, sınıf ve davranış. */
const ZIL = "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9";
const hata = (n: ZilBildirim, e: string, d: string) => (n.type === "error" ? e : d);
const IKON: Record<string, (n: ZilBildirim) => [string, string, string]> = {
  report_fill: () => ["bg-blue-100 dark:bg-blue-900/50", "text-blue-600 dark:text-blue-400", "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"],
  report_approval: () => ["bg-orange-100 dark:bg-orange-900/50", "text-orange-600 dark:text-orange-400", "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"],
  device: (n) => [hata(n, "bg-red-100 dark:bg-red-900/50", "bg-amber-100 dark:bg-amber-900/50"), hata(n, "text-red-600 dark:text-red-400", "text-amber-600 dark:text-amber-400"), "M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18"],
  vehicle: (n) => [hata(n, "bg-red-100 dark:bg-red-900/50", "bg-amber-100 dark:bg-amber-900/50"), hata(n, "text-red-600 dark:text-red-400", "text-amber-600 dark:text-amber-400"), "M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0"],
  offer: () => ["bg-yellow-100 dark:bg-yellow-900/50", "text-yellow-600 dark:text-yellow-400", "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"],
  work_order_ready: () => ["bg-green-100 dark:bg-green-900/50", "text-green-600 dark:text-green-400", "M12 19l9 2-9-18-9 18 9-2zm0 0v-8"],
  parasut: (n) => [hata(n, "bg-red-100 dark:bg-red-900/50", "bg-indigo-100 dark:bg-indigo-900/50"), hata(n, "text-red-600 dark:text-red-400", "text-indigo-600 dark:text-indigo-400"), "M9 12h6m-6 4h6m-7 4h8a2 2 0 002-2V6a2 2 0 00-2-2h-3.586a1 1 0 01-.707-.293L11 2.293a1 1 0 00-.707-.293H8a2 2 0 00-2 2v16a2 2 0 002 2z"],
  invoice: (n) => [n.type === "error" ? "bg-red-100 dark:bg-red-900/50" : n.type === "warning" ? "bg-amber-100 dark:bg-amber-900/50" : "bg-blue-100 dark:bg-blue-900/50", n.type === "error" ? "text-red-600 dark:text-red-400" : n.type === "warning" ? "text-amber-600 dark:text-amber-400" : "text-blue-600 dark:text-blue-400", "M3 10h18M5 6h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z"],
};
/* Alpine :class nesnesindeki sırayla aynı koşullar */
function baslikRenk(n: ZilBildirim) {
  const c: string[] = [];
  if (n.group === "report_fill") c.push("text-blue-700 dark:text-blue-400");
  if (n.group === "report_approval") c.push("text-orange-700 dark:text-orange-400");
  if (n.type === "error") c.push("text-red-700 dark:text-red-400");
  if (n.type === "warning" && n.group !== "offer" && n.group !== "report_approval") c.push("text-amber-700 dark:text-amber-400");
  if (n.group === "offer") c.push("text-yellow-700 dark:text-yellow-400");
  if (n.group === "work_order_ready" || (n.group === "parasut" && n.type === "success")) c.push("text-green-700 dark:text-green-400");
  if (n.group === "parasut" && n.type !== "success" && n.type !== "error") c.push("text-indigo-700 dark:text-indigo-400");
  if (n.group === "invoice" && n.type === "info") c.push("text-blue-700 dark:text-blue-400");
  return [...new Set(c)].join(" ");
}

export function BildirimZili({ ilk, ilkSayi }: { ilk: ZilBildirim[]; ilkSayi: number }) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState(ilk);
  const [unreadCount, setUnreadCount] = useState(ilkSayi);
  const kok = useRef<HTMLDivElement>(null);
  const zil = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const disari = (e: MouseEvent) => { if (kok.current && !kok.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); zil.current?.focus(); } };
    document.addEventListener("click", disari); window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", disari); window.removeEventListener("keydown", esc); };
  }, [open]);

  const markNotificationAsRead = (id: string) => {
    const n = notifications.find((x) => x.id === id);
    if (!n || n.read) return;
    setNotifications((l) => l.map((x) => (x.id === id ? { ...x, read: true } : x)));
    setUnreadCount((c) => Math.max(0, c - 1));
    fetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "POST", headers: { Accept: "application/json" } }).catch(() => {});
  };
  const markAllAsRead = async () => {
    const r = await fetch("/api/notifications/mark-all-read", { method: "POST", headers: { Accept: "application/json" } }).catch(() => null);
    if (r?.ok) { setNotifications((l) => l.map((x) => ({ ...x, read: true }))); setUnreadCount(0); }
  };

  return (
    <div ref={kok} className="relative">
      <button ref={zil} onClick={() => setOpen((o) => !o)} type="button" aria-label="Bildirimler" aria-haspopup="true" aria-controls="bildirim-paneli" aria-expanded={open ? "true" : "false"}
        className={`relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-2 rounded-md text-gray-500 dark:text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 dark:hover:text-gray-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500${open ? " bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300" : ""}`}>
        <svg aria-hidden="true" className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={ZIL}></path> </svg>
        <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[1.1rem] h-[1.1rem] px-1 text-[10px] font-bold text-white bg-red-600 rounded-full leading-none" style={unreadCount > 0 ? undefined : { display: "none" }}>{unreadCount > 99 ? "99+" : unreadCount}</span>
        <span className="sr-only" style={unreadCount > 0 ? undefined : { display: "none" }}>{unreadCount + " okunmamış bildirim"}</span>
      </button>
      <div id="bildirim-paneli" role="region" aria-label="Bildirimler" className="duzlem-bildirim-panel absolute right-0 mt-2 w-96 bg-white dark:bg-gray-800 rounded-xl shadow-xl ring-1 ring-black/10 dark:ring-white/10 z-50 overflow-hidden" style={open ? undefined : { display: "none" }}>
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-gray-100 dark:border-gray-700"> <div className="flex items-center gap-2 min-w-0"> <span className="text-sm font-semibold text-gray-900 dark:text-white">Bildirimler</span> <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 text-xs font-bold text-white bg-red-500 rounded-full" style={unreadCount > 0 ? undefined : { display: "none" }}>{unreadCount}</span> </div>
          <button onClick={markAllAsRead} className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 inline-flex items-center gap-1 shrink-0 min-h-[44px] px-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" title="Tüm bildirimleri okundu işaretle" style={unreadCount > 0 ? undefined : { display: "none" }}> <svg aria-hidden="true" className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg> Tümünü okundu </button> </div>
        <div className="duzlem-bildirim-liste overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700/60">
          {/* orijinaldeki Alpine <template x-if>/<template x-for> kardeşleri: divide-y ilk öğeye de üst çizgi verir */}
          <template></template><template></template>
          {notifications.length === 0 && <div className="flex flex-col items-center justify-center py-12 text-center"> <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-3"> <svg aria-hidden="true" className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={ZIL}></path> </svg> </div> <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Bildirim yok</p> <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Her şey yolunda görünüyor.</p> </div>}
          {notifications.map((n) => { const ik = IKON[n.group]?.(n); return (
            <div key={n.id} onClick={(e) => { markNotificationAsRead(n.id); if (n.url) { e.preventDefault(); window.location.assign(n.url); } }} role="button" tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); (e.currentTarget as HTMLElement).click(); } }}
              className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500${n.read ? "" : " bg-blue-50/60 dark:bg-blue-900/10"}`}>
              <div className="flex-shrink-0 mt-0.5">{ik && <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${ik[0]}`}> <svg aria-hidden="true" className={`w-4 h-4 ${ik[1]}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={ik[2]}></path> </svg> </div>}</div>
              <div className="flex-1 min-w-0"> <div className="flex items-start justify-between gap-2"> <p className={`text-xs font-semibold leading-tight ${baslikRenk(n)}`}>{n.title}</p> <span className="flex-shrink-0 w-2 h-2 mt-0.5 rounded-full bg-blue-500" aria-hidden="true" style={n.read ? { display: "none" } : undefined}></span> <span className="sr-only" style={n.read ? { display: "none" } : undefined}>Okunmamış</span> </div>
                <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5 leading-snug break-words">{n.message}</p> <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1" style={{ display: "none" }}></p> </div>
            </div>); })}
        </div>
        <Link href="/admin/notifications" onClick={() => setOpen(false)} className="block px-4 py-3 text-center text-sm font-medium border-t border-gray-100 dark:border-gray-700 text-blue-600 dark:text-blue-400 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"> Tüm Bildirimleri Gör </Link>
      </div>
    </div>
  );
}
