"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

/* Orijinal /admin/notifications (düz JS) ile aynı DOM, sınıf, metin ve davranış. */
type B = { id: string; group: string; type: string; title: string; message: string; url: string | null; read: boolean; created_at: string };
type Meta = { current_page: number; last_page: number; total: number; unread_total: number };
type Durum = "yukleniyor" | "liste" | "bos" | "hata";

function formatRelative(s: string) {
  const d = new Date(s.replace(" ", "T")); const diff = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diff < 1) return "Şimdi"; if (diff < 60) return diff + " dk önce";
  const h = Math.floor(diff / 60); if (h < 24) return h + " saat önce";
  const dd = Math.floor(h / 24); if (dd < 7) return dd + " gün önce";
  return d.toLocaleDateString("tr-TR");
}
function groupConfig(n: B) {
  const hata = n.type === "error";
  const map: Record<string, { icon: string; bg: string; iconColor: string }> = {
    report_fill: { icon: "edit", bg: "bg-blue-100 dark:bg-blue-900/40", iconColor: "text-blue-700 dark:text-blue-300" },
    report_approval: { icon: "check_circle", bg: "bg-orange-100 dark:bg-orange-900/40", iconColor: "text-orange-700 dark:text-orange-300" },
    work_order_ready: { icon: "send", bg: "bg-green-100 dark:bg-green-900/40", iconColor: "text-green-700 dark:text-green-300" },
    device: { icon: "memory", bg: hata ? "bg-red-100 dark:bg-red-900/40" : "bg-amber-100 dark:bg-amber-900/40", iconColor: hata ? "text-red-700 dark:text-red-300" : "text-amber-700 dark:text-amber-300" },
    vehicle: { icon: "directions_car", bg: hata ? "bg-red-100 dark:bg-red-900/40" : "bg-amber-100 dark:bg-amber-900/40", iconColor: hata ? "text-red-700 dark:text-red-300" : "text-amber-700 dark:text-amber-300" },
    offer: { icon: "event", bg: "bg-yellow-100 dark:bg-yellow-900/40", iconColor: "text-yellow-700 dark:text-yellow-300" },
    parasut: { icon: "receipt_long", bg: "bg-indigo-100 dark:bg-indigo-900/40", iconColor: "text-indigo-700 dark:text-indigo-300" },
    invoice: { icon: "credit_card", bg: "bg-blue-100 dark:bg-blue-900/40", iconColor: "text-blue-700 dark:text-blue-300" },
  };
  return map[n.group] || { icon: "notifications", bg: "bg-surface-100", iconColor: "text-text-secondary" };
}
const FILTRE: [string, string, string][] = [["all", "list", "Tümü"], ["unread", "mark_email_unread", "Okunmamış"], ["read", "drafts", "Okunmuş"]];
const gizle = (b: boolean) => (b ? " hidden" : "");

export function BildirimGecmisi() {
  const [filtre, setFiltre] = useState("all");
  const [sayfa, setSayfa] = useState(1);
  const [durum, setDurum] = useState<Durum>("yukleniyor");
  const [liste, setListe] = useState<B[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [okunmamis, setOkunmamis] = useState(0);
  const [tumuMesgul, setTumuMesgul] = useState(false);

  const yukle = useCallback(async (f: string, p: number) => {
    setDurum("yukleniyor");
    try {
      const res = await fetch(`/api/notifications/history?${new URLSearchParams({ page: String(p), filter: f })}`, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const r = await res.json();
      if (r.status !== "success") throw new Error("history fetch failed");
      setListe(r.data || []); setMeta(r.meta || null); setOkunmamis(r.meta?.unread_total ?? 0);
      setDurum((r.data || []).length ? "liste" : "bos");
    } catch (e) { console.error(e); setDurum("hata"); }
  }, []);
  useEffect(() => { queueMicrotask(() => yukle(filtre, sayfa)); }, [yukle, filtre, sayfa]);

  const handleClick = async (id: string, url: string | null) => {
    try { const res = await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "POST", headers: { Accept: "application/json" } }); if (!res.ok) throw new Error("HTTP " + res.status); }
    catch { toast.error("Bildirim okundu olarak işaretlenemedi."); }
    if (url) window.location.assign(url); else yukle(filtre, sayfa);
  };
  const markAllAsRead = async () => {
    setTumuMesgul(true);
    try {
      const res = await fetch("/api/notifications/mark-all-read", { method: "POST", headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("HTTP " + res.status);
      toast.success("Tüm bildirimler okundu işaretlendi."); await yukle(filtre, sayfa);
    } catch { toast.error("İşlem başarısız."); }
    setTumuMesgul(false);
  };
  const goToPage = (p: number) => { if (p < 1) return; setSayfa(p); };
  const sayfaGor = durum !== "yukleniyor" && durum !== "hata" && !!meta?.total;

  return (
    <div className="space-y-5 pb-10">
      <div> <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-6"> <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"> <div className="min-w-0"> <h1 className="text-h2 font-semibold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[40px] leading-none" aria-hidden="true">notifications</i> Bildirimler </h1> <p className="text-text-muted mt-1">Tüm bildirim geçmişi. Tıklayarak ilgili sayfaya gidin veya okundu işaretleyin.</p> </div>
        <div className="flex items-center gap-2 shrink-0"> <span id="unread-badge" role="status" className={"inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-200 border border-brand-200 dark:border-brand-600/60" + gizle(okunmamis <= 0)}> <span className="w-2 h-2 rounded-full bg-brand-600" aria-hidden="true"></span> <span id="unread-count">{okunmamis}</span> okunmamış </span>
          <button id="mark-all-btn" onClick={markAllAsRead} disabled={tumuMesgul || okunmamis <= 0} className="inline-flex items-center px-4 py-2 rounded text-sm font-medium transition-colors bg-surface-100 text-text-primary border border-surface-200 hover:bg-surface-200 dark:bg-surface-50 dark:text-text-primary dark:border-surface-200 dark:hover:bg-surface-100 disabled:opacity-50 disabled:pointer-events-none"> <span className="material-icons text-base mr-2" aria-hidden="true">done_all</span> <span className="hidden sm:inline">Tümünü Okundu İşaretle</span> <span className="sm:hidden">Tümünü okundu işaretle</span> </button> </div> </div> </div> </div>
      <div> <div className="bg-surface-0 border border-surface-200 shadow-sm rounded-xl overflow-hidden">
        <div className="border-b border-surface-200"> <nav className="flex gap-1.5 px-3 sm:px-4 pt-3 pb-3 overflow-x-auto scrollbar-hide" aria-label="Filtre">
          {FILTRE.map(([k, ik, l]) => <button key={k} type="button" data-filter={k} aria-pressed={filtre === k ? "true" : "false"} onClick={() => { setFiltre(k); setSayfa(1); }} className={`filter-tab${filtre === k ? " is-active" : ""} inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-lg text-sm font-medium transition-all`}> <span className="material-icons text-[18px] hidden sm:inline" aria-hidden="true">{ik}</span> {l} </button>).flatMap((x, i) => (i ? [" ", x] : [x]))}
        </nav> </div>
        <div id="loading-state" className={"p-5 sm:p-6 space-y-3" + gizle(durum !== "yukleniyor")} role="status" aria-label="Bildirimler yükleniyor">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="animate-pulse rounded-lg border border-surface-200 p-4 flex items-start gap-3"> <div className="w-9 h-9 bg-surface-100 rounded-lg shrink-0"></div> <div className="flex-1 space-y-2"> <div className="h-3.5 bg-surface-100 rounded w-1/3"></div> <div className="h-3 bg-surface-50 rounded w-2/3"></div> </div> </div>)}
        </div>
        <div id="empty-state" className={"px-6 py-16 text-center" + gizle(durum !== "bos")} role="status"> <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-surface-100 mb-3"> <span className="material-icons text-3xl text-text-muted" aria-hidden="true">notifications_off</span> </div> <h3 className="text-sm font-medium text-text-primary">Bildirim yok</h3> <p className="text-xs text-text-muted mt-1">Bu filtre için kayıt bulunmadı.</p> </div>
        <div id="error-state" className={"px-6 py-16 text-center" + gizle(durum !== "hata")} role="alert"> <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-surface-100 mb-3"> <span className="material-icons text-3xl text-text-muted" aria-hidden="true">error_outline</span> </div> <h3 className="text-sm font-medium text-text-primary">Bildirimler yüklenemedi</h3> <p className="text-xs text-text-muted mt-1">Bağlantıyı kontrol edip yeniden deneyin.</p> <button type="button" onClick={() => yukle(filtre, sayfa)} className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded text-sm bg-surface-0 border border-surface-200 text-text-secondary hover:bg-surface-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"> <span className="material-icons text-base" aria-hidden="true">refresh</span>Yeniden dene </button> </div>
        <div id="notifications-list" className={"divide-y divide-surface-200" + gizle(durum !== "liste")} role="list" aria-label="Bildirim listesi">
          {liste.map((n) => { const g = groupConfig(n); return (
            <button key={n.id} type="button" role="listitem" data-id={n.id} onClick={() => handleClick(n.id, n.url)} className={`w-full text-left flex items-start gap-4 p-4 sm:px-6 cursor-pointer transition-colors hover:bg-surface-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600${n.read ? "" : " bg-brand-50/40 dark:bg-brand-50/10"}`}>
              <div className={`w-10 h-10 rounded-lg ${g.bg} flex items-center justify-center shrink-0`} aria-hidden="true"> <span className={`material-icons text-[20px] ${g.iconColor}`}>{g.icon}</span> </div>
              <div className="flex-1 min-w-0"> <div className="flex items-start justify-between gap-2"> <p className="text-sm font-semibold break-words min-w-0 text-text-primary">{n.title}</p> <div className="flex items-center gap-2 shrink-0"> {!n.read && <><span className="w-2 h-2 rounded-full bg-brand-600" aria-hidden="true"></span><span className="sr-only">Okunmamış:</span></>} <span className="text-[11px] text-text-muted">{n.created_at ? formatRelative(n.created_at) : ""}</span> </div> </div> <p className="text-sm text-text-secondary mt-1 break-words">{n.message}</p> </div>
            </button>); })}
        </div>
        <div id="pagination" className={"px-5 py-3 border-t border-surface-200 bg-surface-50/60 flex items-center justify-between gap-2" + gizle(!sayfaGor)}> <p className="text-xs text-text-muted"> <span id="page-info" role="status">{meta ? `Sayfa ${meta.current_page} / ${meta.last_page} · Toplam ${meta.total}` : ""}</span> </p>
          <div className="flex gap-1"> <button id="prev-page" type="button" aria-label="Önceki sayfa" onClick={() => goToPage(sayfa - 1)} disabled={!meta || meta.current_page <= 1} className="inline-flex items-center justify-center w-9 h-9 rounded text-sm bg-surface-0 border border-surface-200 text-text-secondary hover:bg-surface-100 disabled:opacity-40 disabled:pointer-events-none"> <span className="material-icons text-base" aria-hidden="true">chevron_left</span> </button> <button id="next-page" type="button" aria-label="Sonraki sayfa" onClick={() => goToPage(sayfa + 1)} disabled={!meta || meta.current_page >= meta.last_page} className="inline-flex items-center justify-center w-9 h-9 rounded text-sm bg-surface-0 border border-surface-200 text-text-secondary hover:bg-surface-100 disabled:opacity-40 disabled:pointer-events-none"> <span className="material-icons text-base" aria-hidden="true">chevron_right</span> </button> </div> </div>
      </div> </div>
    </div>
  );
}
